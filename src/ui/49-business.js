/* ---------- В6 «Своё дело» (движок — src/engine/58-business.js, Codex PR #280) ---------- */
// Pure UI layer reading ONLY SIM.heroBusiness(S), SIM.dayIntentView(S, id), S.dayIntents, S._a, S._g.
// Every action is available ONLY when its command in SIM.heroBusiness(S) is non-null, requires explicit confirmation
// showing full consequences before queueing, and re-reads SIM.heroBusiness(S) after response.

const BIZ_UI = {
  rev: 0,
  pickHand: {},     // { [bid]: handId }
  confirm: null,    // { bid, gid, kind: 'buy'|'contest'|'wage'|'share'|'release'|'expand'|'sell'|'exit', label, warn[], cmd }
  last: null        // { id, bid, gid, label, t }
};

function bizRefreshCard() {
  if (typeof selThing !== 'undefined' && selThing && typeof renderThingCard === 'function') renderThingCard();
  else if (typeof card === 'function') card();
}

function resetBusinessUi() {
  BIZ_UI.pickHand = {};
  BIZ_UI.confirm = null;
  BIZ_UI.last = null;
  BIZ_UI.rev++;
}

function bizView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroBusiness !== 'function') return { owned: [], offers: [] };
  return SIM.heroBusiness(S);
}

function bizFmtSigned(v) {
  const r = Math.round((v || 0) * 100) / 100;
  if (Math.abs(r) < 0.005) return '0 мер';
  const sign = r > 0 ? '+' : '−';
  const abs = Math.abs(r);
  const str = String(abs).replace('.', ',');
  const w = abs !== Math.round(abs) ? 'меры' : (abs % 10 === 1 && abs % 100 !== 11 ? 'мера' : abs % 10 > 1 && abs % 10 < 5 && (abs % 100 < 12 || abs % 100 > 14) ? 'меры' : 'мер');
  return `${sign}${str} ${w}`;
}

function bizFmtM(v) {
  const r = Math.round((v || 0) * 100) / 100;
  const str = String(r).replace('.', ',');
  const w = r !== Math.round(r) ? 'меры' : (r % 10 === 1 && r % 100 !== 11 ? 'мера' : r % 10 > 1 && r % 10 < 5 && (r % 100 < 12 || r % 100 > 14) ? 'меры' : 'мер');
  return `${str} ${w}`;
}

function bizSkillWord(v) {
  if (v >= 0.72) return 'мастер';
  if (v >= 0.42) return 'умелый';
  return 'новичок';
}

function bizDraftFor(gid, bid) {
  if (!S) return null;
  return (S.dayIntents || []).find(d => d.status === 'draft' && d.kind === 'business' && d.args?.g === gid && d.args?.bid === bid) || null;
}

function bizFeedback(gid, bid) {
  const L = BIZ_UI.last;
  if (!L || !S || L.gid !== gid || L.bid !== bid) return null;
  const view = typeof SIM.dayIntentView === 'function'
    ? SIM.dayIntentView(S, L.id)
    : ((S.intentResults && S.intentResults[L.id]) || (S.dayIntents || []).find(d => d.id === L.id) || null);
  if (!view) return null;
  if (view.status === 'draft') {
    return { tone: 'wait', text: `Ждёт рассвета: ${L.label}.`, id: L.id, draft: true };
  }
  if (view.status === 'cancelled' || !view.result) {
    return { tone: 'neutral', text: 'Отменено.' };
  }
  if (!view.result.ok) {
    return { tone: 'bad', text: view.result.why || 'Сейчас это не сделать.' };
  }
  if (view.result.won === false) {
    return { tone: 'warn', text: `Сосед заплатил и получил дело. ${view.result.said || ''}`.trim() };
  }
  return { tone: 'good', text: view.result.said || `Исполнено: ${L.label}.` };
}

/* ----- 1. Extension hook from В4 («На уме»): open map spot & matching offer card ----- */
function businessOpenOffer(row) {
  if (!row || !row.where || !row.cmd?.args?.bid) return false;
  const gid = row.where.g;
  const bid = row.cmd.args.bid;
  const { offers } = bizView();
  const offer = offers.find(o => o.where.g === gid && o.bid === bid);
  if (!offer) return false;

  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.2);
  if (typeof vt !== 'undefined') vt = { x: offer.where.x, y: offer.where.y, z };
  if (typeof fly3D === 'function') fly3D(offer.where.x, offer.where.y, false, 220);
  if (typeof selectThing === 'function') {
    selectThing({ kind: 'build', gid, bid });
  }
  return true;
}

/* ----- 2. Confirmation box inside Building Card ----- */
function bizConfirmHtml(gid, bid) {
  const C = BIZ_UI.confirm;
  if (!C || C.gid !== gid || C.bid !== bid) return '';
  return `<div class="biz-confirm">
    <div class="biz-c-title">${esc(C.label)}</div>
    ${C.warn && C.warn.length ? `<ul class="biz-c-list">${C.warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    <div class="biz-c-acts">
      <button type="button" class="biz-btn is-main" data-biz-send>Подтвердить</button>
      <button type="button" class="biz-btn is-ghost" data-biz-cancel>Отмена</button>
    </div>
  </div>`;
}

/* ----- 3. Building Card section: Offer (offers[]) OR Owned business (owned[]) ----- */
function businessBuildSectionHtml(g, b) {
  if (!S || !g || !b || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroBusiness !== 'function') return '';
  const { owned, offers } = bizView();
  const own = owned.find(x => x.where.g === g.id && x.bid === b.id);
  const offer = !own && offers.find(x => x.where.g === g.id && x.bid === b.id);
  const fb = bizFeedback(g.id, b.id);
  const draft = bizDraftFor(g.id, b.id);

  if (!own && !offer) {
    // Still display last feedback (e.g., lost contest won === false or sold/exited) right on the building card
    if (!fb) return '';
    return `<div class="ci-sec biz-sec">
      <h4 class="ci-kicker">Своё дело</h4>
      <div class="biz-fb tone-${fb.tone}">${esc(fb.text)}</div>
    </div>`;
  }

  const fbHtml = fb
    ? `<div class="biz-fb tone-${fb.tone}">${esc(fb.text)}${fb.draft ? ` <button type="button" class="evlink" data-hero-cancel="${esc(fb.id)}">отменить</button>` : ''}</div>`
    : '';
  const draftHtml = draft && !(fb && fb.draft)
    ? `<div class="biz-fb tone-wait">Приказ ждёт рассвета <button type="button" class="evlink" data-hero-cancel="${esc(draft.id)}">отменить</button></div>`
    : '';

  /* --- A. Purchase / Contest offer (offers[]) --- */
  if (offer) {
    const ownerLink = S._a && S._a.has(offer.owner) && typeof personBtn === 'function' ? personBtn(offer.owner) : esc(offer.name);
    const rivalLink = offer.rival != null && S._a && S._a.has(offer.rival) && typeof personBtn === 'function' ? personBtn(offer.rival) : '';
    const a = typeof heroA === 'function' ? heroA() : null;
    const stockTxt = a ? bizFmtM(a.wealth) : '';

    return `<div class="ci-sec biz-sec is-offer" data-biz-g="${g.id}" data-biz-id="${esc(b.id)}">
      <h4 class="ci-kicker">Купить дело</h4>
      ${fbHtml}${draftHtml}
      <ul class="biz-facts">
        <li><b>Хозяин:</b> ${ownerLink}</li>
        <li><b>Состояние:</b> ${offer.worn ? '<span class="biz-worn">изношено</span>' : 'в рабочем состоянии'}${offer.expanded ? ' · расширено' : ''}</li>
        <li><b>Цена выкупа:</b> ${esc(bizFmtM(offer.price))} зерна${stockTxt ? ` <small>(у вас ${esc(stockTxt)})</small>` : ''}</li>
        <li><b>Почему продают:</b> ${esc(offer.why)}</li>
        ${offer.rival != null ? `<li><b>Соперник:</b> ${rivalLink || 'сосед'} — предлагает ${esc(bizFmtM(offer.rivalPrice))} зерна</li>` : ''}
      </ul>
      <p class="biz-risk">${esc(offer.risk)}</p>
      ${offer.contest ? `<div class="biz-contest-box">
        <div class="biz-k-sub">Два способа покупки</div>
        <p class="biz-note">1) <b>Выкуп без торгов</b> за ${esc(bizFmtM(offer.price))} — дело сразу ваше.<br>
        2) <b>Торги с соперником</b> за ${esc(bizFmtM(offer.contest.price))} — хозяин выберет одного по доверию; <b>победитель обязуется год не продавать и не закрывать дело</b>. Если победит сосед, он заплатит и получит дело, а вы ничего не потеряете.</p>
      </div>` : ''}
      <div class="biz-acts">
        ${offer.cmd
          ? `<button type="button" class="biz-btn is-main" data-biz-act="buy|${g.id}|${esc(b.id)}">Купить за ${esc(bizFmtM(offer.price))}</button>`
          : `<span class="biz-unavail">Для выкупа без торгов нужно ${esc(bizFmtM(offer.price))} зерна.</span>`}
        ${offer.contest && offer.contest.cmd
          ? `<button type="button" class="biz-btn" data-biz-act="contest|${g.id}|${esc(b.id)}">${esc(offer.contest.title)}</button>`
          : ''}
      </div>
      ${bizConfirmHtml(g.id, b.id)}
    </div>`;
  }

  /* --- B. Owned establishment (owned[]) --- */
  const ownerLink = S._a && S._a.has(own.owner) && typeof personBtn === 'function' ? personBtn(own.owner) : esc(own.name);
  const pledgeStr = own.pledged != null && typeof SIM.date === 'function' ? SIM.date(own.pledged, S.climate) : '';
  const mgr = own.manager;
  const mgrLink = mgr && S._a && S._a.has(mgr.id) && typeof personBtn === 'function' ? personBtn(mgr.id) : (mgr ? esc(mgr.name) : '');
  const nextPayStr = mgr && mgr.nextPay != null && typeof SIM.date === 'function' ? SIM.date(mgr.nextPay, S.climate) : '';
  const cur = own.current;

  const profitVal = cur ? bizFmtSigned(cur.profit) : 'пока нет';
  const profitCls = cur ? (cur.profit > 0.005 ? 'is-up' : cur.profit < -0.005 ? 'is-down' : '') : '';
  const balVal = bizFmtSigned(own.balance);
  const balCls = own.balance > 0.005 ? 'is-up' : own.balance < -0.005 ? 'is-down' : '';

  let mgrHtml = '';
  if (mgr) {
    mgrHtml = `<div class="biz-sub">
      <div class="biz-k-sub">Управляющий</div>
      <p class="biz-mline">${mgrLink} · ${esc(mgr.terms)}${nextPayStr ? ` · ближайшая плата: <b>${esc(nextPayStr)}</b>` : ''}</p>
      ${own.release ? `<div class="biz-acts"><button type="button" class="biz-btn is-ghost" data-biz-act="release|${g.id}|${esc(b.id)}">Отозвать управляющего</button></div>` : ''}
    </div>`;
  } else if (own.hands && own.hands.length) {
    const selId = BIZ_UI.pickHand[b.id] != null && own.hands.some(h => h.id === BIZ_UI.pickHand[b.id])
      ? BIZ_UI.pickHand[b.id]
      : own.hands[0].id;
    const picked = own.hands.find(h => h.id === selId) || own.hands[0];
    const opts = own.hands.map(h => `<option value="${h.id}"${h.id === selId ? ' selected' : ''}>${esc(h.name)} (${bizSkillWord(h.skill)})</option>`).join('');
    mgrHtml = `<div class="biz-sub">
      <div class="biz-k-sub">Нанять управляющего</div>
      <div class="biz-hire-ctrl">
        <select class="biz-sel" data-biz-hand="${esc(b.id)}" aria-label="Выбрать управляющего">${opts}</select>
      </div>
      <div class="biz-acts">
        ${picked.wage ? `<button type="button" class="biz-btn" data-biz-act="wage|${g.id}|${esc(b.id)}|${picked.id}" title="${esc(picked.terms.wage)}">За плату (0,25/30 дн.)</button>` : '<span class="biz-unavail">На аванс (0,25 меры) не хватает зерна</span>'}
        ${picked.share ? `<button type="button" class="biz-btn is-main" data-biz-act="share|${g.id}|${esc(b.id)}|${picked.id}" title="${esc(picked.terms.share)}">За долю (⅕ выручки)</button>` : ''}
      </div>
    </div>`;
  } else {
    mgrHtml = `<div class="biz-sub"><div class="biz-k-sub">Управляющий</div><p class="note">Нет свободных жителей для найма.</p></div>`;
  }

  return `<div class="ci-sec biz-sec is-owned" data-biz-g="${g.id}" data-biz-id="${esc(b.id)}">
    <h4 class="ci-kicker">Ваше дело · ${esc(own.title)}</h4>
    ${fbHtml}${draftHtml}
    <div class="biz-ledger">
      <span class="biz-stat ${profitCls}"><b>Прибыль за сезон:</b> ${esc(profitVal)}</span>
      <span class="biz-stat ${balCls}"><b>С учётом покупки:</b> ${esc(balVal)}</span>
    </div>
    ${cur ? `<p class="biz-breakdown">Выручка ${esc(bizFmtM(cur.receipts))}${cur.extra ? ` + услуги ${esc(bizFmtM(cur.extra))} (${cur.customers} чел.)` : ''}${cur.paid ? `, плата ${esc(bizFmtM(cur.paid))}` : ''}${cur.taken ? `, взято себе ${esc(bizFmtM(cur.taken))}` : ''}.</p>` : ''}
    <ul class="biz-facts">
      <li><b>Хозяин:</b> ${ownerLink}</li>
      <li><b>Услуга управляющего:</b> ${esc(own.service)}</li>
      <li><b>Улучшение:</b> ${own.expanded ? `${esc(own.expansion)} — уже сделано` : `${esc(own.expansion)} — нет`}</li>
      <li><b>Состояние:</b> ${own.worn ? '<span class="biz-worn">изношено</span>' : 'крепкое'}</li>
      ${pledgeStr ? `<li><b>Ограничение:</b> нельзя продать и закрыть до ${esc(pledgeStr)}</li>` : ''}
    </ul>
    ${mgrHtml}
    <div class="biz-sub">
      <div class="biz-k-sub">Распоряжения</div>
      <div class="biz-acts">
        ${own.expand ? `<button type="button" class="biz-btn is-main" data-biz-act="expand|${g.id}|${esc(b.id)}">${esc(own.expansion)} (4 меры)</button>` : ''}
        ${own.sell ? `<button type="button" class="biz-btn" data-biz-act="sell|${g.id}|${esc(b.id)}">Продать ${esc(own.sell.name)} за ${esc(bizFmtM(own.sell.price))}</button>` : ''}
        ${own.exit ? `<button type="button" class="biz-btn is-danger" data-biz-act="exit|${g.id}|${esc(b.id)}">${esc(own.exit.title)}</button>` : ''}
      </div>
      ${!own.expand && !own.sell && !own.exit ? `<p class="note">${pledgeStr ? `Продажа и закрытие откроются после ${esc(pledgeStr)}.` : 'Сейчас нет доступных распоряжений.'}</p>` : ''}
    </div>
    ${bizConfirmHtml(g.id, b.id)}
  </div>`;
}

/* ----- 4. Compact Hero Pane shortcut list (quick access to owned shops & offers) ----- */
function bizRenderKey() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroBusiness !== 'function') return '';
  const { owned, offers } = bizView();
  return `${owned.map(o => `${o.bid}:${o.balance}:${o.manager?.id || 0}:${o.expanded ? 1 : 0}`).join(',')}|${offers.map(o => `${o.bid}:${o.price}`).join(',')}|${BIZ_UI.rev}`;
}

function heroBusinessHtml() {
  const { owned, offers } = bizView();
  if (!owned.length && !offers.length) return '';
  const ownedRows = owned.map(o => `<li class="biz-hrow">
    <div class="biz-hmain"><b>${esc(o.title)}</b> <small>${o.manager ? `ведёт ${esc(o.manager.name)}` : 'без управляющего'}</small></div>
    <div class="biz-hnums"><span>Сезон: ${esc(o.current ? bizFmtSigned(o.current.profit) : '0')}</span> · <span>Итог: ${esc(bizFmtSigned(o.balance))}</span></div>
    <button type="button" class="biz-btn" data-biz-open="${o.where.g}|${esc(o.bid)}|${Math.round(o.where.x)}|${Math.round(o.where.y)}">Открыть</button>
  </li>`).join('');
  const offerRows = offers.map(o => `<li class="biz-hrow is-offer">
    <div class="biz-hmain"><b>${esc(o.title)}</b> <small>хозяин ${esc(o.name)} · ${esc(bizFmtM(o.price))}</small></div>
    <button type="button" class="biz-btn is-main" data-biz-open="${o.where.g}|${esc(o.bid)}|${Math.round(o.where.x)}|${Math.round(o.where.y)}">Посмотреть</button>
  </li>`).join('');
  return `<details class="rel hero-biz" open>
    <summary><b>Своё дело</b> <small class="note">${owned.length ? `своих: ${owned.length}` : ''}${owned.length && offers.length ? ' · ' : ''}${offers.length ? `продаётся: ${offers.length}` : ''}</small></summary>
    <ul class="biz-hlist">${ownedRows}${offerRows}</ul>
  </details>`;
}

/* ----- 5. Event listeners ----- */
document.addEventListener('change', e => {
  const sel = e.target && e.target.closest && e.target.closest('[data-biz-hand]');
  if (!sel) return;
  BIZ_UI.pickHand[sel.dataset.bizHand] = Number(sel.value);
  BIZ_UI.rev++;
  bizRefreshCard();
});

document.addEventListener('click', async e => {
  const t = e.target && e.target.closest && e.target.closest('[data-biz-open],[data-biz-act],[data-biz-send],[data-biz-cancel]');
  if (!t || !S || typeof heroOn !== 'function' || !heroOn()) return;

  if (t.dataset.bizOpen) {
    const [gidS, bid, xS, yS] = t.dataset.bizOpen.split('|');
    const gid = +gidS, x = +xS, y = +yS;
    if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
    const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.2);
    if (typeof vt !== 'undefined') vt = { x, y, z };
    if (typeof fly3D === 'function') fly3D(x, y, false, 220);
    if (typeof selectThing === 'function') selectThing({ kind: 'build', gid, bid });
    return;
  }

  if (t.dataset.bizCancel !== undefined) {
    BIZ_UI.confirm = null;
    BIZ_UI.rev++;
    bizRefreshCard();
    return;
  }

  if (t.dataset.bizAct) {
    const parts = t.dataset.bizAct.split('|');
    const kind = parts[0], gid = +parts[1], bid = parts[2], extraId = parts[3] != null ? +parts[3] : null;
    const { owned, offers } = bizView();
    const own = owned.find(x => x.where.g === gid && x.bid === bid);
    const offer = offers.find(x => x.where.g === gid && x.bid === bid);

    let cfg = null;
    if (kind === 'buy' && offer && offer.cmd) {
      cfg = {
        gid, bid, kind, cmd: offer.cmd,
        label: `Выкупить ${offer.kind === 'mill' ? 'мельницу' : 'корчму'} за ${bizFmtM(offer.price)} зерна`,
        warn: [
          `С вашего запаса спишется ${bizFmtM(offer.price)} зерна в пользу ${offer.name}.`,
          offer.risk
        ].filter(Boolean)
      };
    } else if (kind === 'contest' && offer && offer.contest && offer.contest.cmd) {
      cfg = {
        gid, bid, kind, cmd: offer.contest.cmd,
        label: offer.contest.title,
        warn: [
          offer.contest.risk,
          !(/год не продавать/i.test(offer.contest.risk || '')) ? 'Победитель обязуется год не продавать и не закрывать дело.' : ''
        ].filter(Boolean)
      };
    } else if (kind === 'wage' && own) {
      const h = own.hands.find(x => x.id === extraId);
      if (h && h.wage) cfg = {
        gid, bid, kind, cmd: h.wage,
        label: `Нанять ${h.name} за плату`,
        warn: [`Условие: ${h.terms.wage}. Первые 0,25 меры спишутся сразу.`]
      };
    } else if (kind === 'share' && own) {
      const h = own.hands.find(x => x.id === extraId);
      if (h && h.share) cfg = {
        gid, bid, kind, cmd: h.share,
        label: `Нанять ${h.name} за долю`,
        warn: [`Условие: ${h.terms.share}.`]
      };
    } else if (kind === 'release' && own && own.release) {
      cfg = {
        gid, bid, kind, cmd: own.release,
        label: `Отозвать управляющего (${own.manager?.name || ''})`,
        warn: ['Управляющий перестанет вести дело и освободится для других поручений.']
      };
    } else if (kind === 'expand' && own && own.expand) {
      cfg = {
        gid, bid, kind, cmd: own.expand,
        label: `${own.expansion} за 4 меры зерна`,
        warn: ['4 меры зерна перейдут управляющему; дело сможет обслуживать вдвое больше людей.']
      };
    } else if (kind === 'sell' && own && own.sell && own.sell.cmd) {
      cfg = {
        gid, bid, kind, cmd: own.sell.cmd,
        label: `Продать дело (${own.sell.name}) за ${bizFmtM(own.sell.price)} зерна`,
        warn: [`Вы получите ${bizFmtM(own.sell.price)} зерна и передадите постройку новому хозяину.`]
      };
    } else if (kind === 'exit' && own && own.exit && own.exit.cmd) {
      cfg = {
        gid, bid, kind, cmd: own.exit.cmd,
        label: own.exit.title,
        warn: [
          'Владелец ничего не получит — платы за передачу или закрытие не будет.',
          own.kind === 'mill' ? 'Мельница перейдёт общине безвозмездно.' : 'Корчма закроется навсегда.'
        ]
      };
    }
    BIZ_UI.confirm = cfg;
    BIZ_UI.rev++;
    bizRefreshCard();
    document.querySelector('#card .biz-confirm')?.scrollIntoView({ block: 'nearest' }); // the card is long: the answer must be in sight
    return;
  }

  if (t.dataset.bizSend !== undefined) {
    const C = BIZ_UI.confirm;
    if (!C || !C.cmd) return;
    const intentId = `h${S.tick}-${++HERO_UI.cmd}-${(S.evId || 0) % 997}`;
    const view = await mainRunner.queueIntent({ id: intentId, day: S.tick, revision: 1, ...C.cmd });
    BIZ_UI.last = { id: intentId, gid: C.gid, bid: C.bid, label: C.label, t: S.tick };
    BIZ_UI.confirm = null;
    BIZ_UI.rev++;
    if (view) {
      (S.heroOrders || (S.heroOrders = [])).push([intentId, C.label]);
      if (S.heroOrders.length > 40) S.heroOrders.shift();
      HERO_UI.msg = `Записано: ${C.label}. Решится на рассвете.`;
      HERO_UI.msgT = S.tick;
    } else {
      HERO_UI.msg = 'Это сейчас не сделать.';
      HERO_UI.msgT = S.tick;
    }
    bizRefreshCard();
    if (typeof heroRender === 'function') heroRender(true);
    if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
  }
});
