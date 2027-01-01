/* ---------- В6 «Своё дело» (движок — src/engine/58-business.js, Codex PR #280) ---------- */
// Pure UI layer reading ONLY SIM.heroBusiness(S), SIM.dayIntentView(S, id), S.dayIntents, S._a, S._g.
// Every action is available ONLY when its command in SIM.heroBusiness(S) is non-null. The command goes to
// SIM.queueDayIntent exactly as the engine gave it: no price, amount or person is made up or counted here.
// What spends grain, binds people or moves the family is confirmed first, with the consequences named; what costs
// nothing (BIZ_QUICK) is ordered with one press, and until dawn any order can be taken back.
// Q4: the family business (actions, cash, firewood, suppliers, the order for a fair, a shop left in another village,
// the archive of lost ones). The same words and buttons serve the big card and the small one by the building (49-shop-card).

const BIZ_UI = {
  rev: 0,
  pickHand: {},     // { [bid]: handId }
  confirm: null,    // { gid, bid, kind: 'buy'|'contest'|'wage'|'share'|'release'|'expand'|'sell'|'exit'|'do', extra }: words and command are read anew
  last: null,       // { id, bid, gid, label, t }
  busy: false,      // an order is on its way to the worker
  lostOpen: false   // the archive of lost shops is unfolded
};
const BIZ_QUICK = new Set(['batch', 'serve', 'market', 'collect']);
const BIZ_RAW = { freshFood: ['улов', 'улова', 'уловом'], wool: ['шерсть', 'шерсти', 'шерстью'], wood: ['дрова', 'дров', 'дровами'] };
const BIZ_OUT = { smokehouse: 'копчёного', loom: 'ткани' };
const BIZ_FEW = 30; // how many days an ended contract or a sold batch is still worth a line

function bizRefreshCard() {
  const near = typeof SHOP_CARD !== 'undefined' && SHOP_CARD.isOpen();
  if (near) SHOP_CARD.refresh(true);
  if (typeof selThing !== 'undefined' && selThing && typeof renderThingCard === 'function') renderThingCard();
  else if (!near && typeof card === 'function') card();
}

function resetBusinessUi() {
  BIZ_UI.pickHand = {};
  BIZ_UI.confirm = null;
  BIZ_UI.last = null;
  BIZ_UI.busy = false;
  BIZ_UI.rev++;
}

// The card by the building asks for the view every frame: the same answer serves for a fifth of a second of the same day
let bizSeen = { S: null, tick: -1, at: 0, v: null };
function bizView(fresh) {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroBusiness !== 'function') return { owned: [], offers: [], lost: [] };
  const now = performance.now();
  if (fresh || bizSeen.S !== S || bizSeen.tick !== S.tick || now - bizSeen.at > 200) {
    bizSeen = { S, tick: S.tick, at: now, v: { owned: [], offers: [], lost: [], ...SIM.heroBusiness(S) } };
  }
  return bizSeen.v;
}
const bizOwned = (gid, bid, fresh) => bizView(fresh).owned.find(x => x.where.g === gid && x.bid === bid) || null;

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

const bizDays = n => `${n}\u00a0${n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'дня' : 'дней'}`;
function bizName(id, cas) {
  const a = S._a && S._a.get(id);
  return a ? (cas && typeof SIM.nameCase === 'function' ? SIM.nameCase(a, cas) : a.name) : '';
}

/* ----- Q4: what the family business has and where its people are, in plain words ----- */
// the supplier: where he is now (road) and how long the bargain holds (deal). He walks to the neighbours, and for a
// smokehouse to the forest for firewood and to the shore for a catch too: trip.cell and trip.node say so
function bizSupplyView(own) {
  const sp = own && own.supply;
  if (!sp) return null;
  const name = bizName(sp.who) || 'Поставщик', trip = sp.trip || null, left = sp.until - S.tick;
  const load = BIZ_RAW[trip && trip.kind || sp.kind] || ['сырьё', 'сырья', 'сырьём'], goods = own.kind === 'smokehouse' ? 'улов и дрова' : own.kind === 'loom' ? 'шерсть' : 'сырьё';
  let road = '', short = '';
  if (trip) {
    const g = S._g.get(trip.to);
    const [there, back] = trip.cell != null ? ['в лес', 'из леса'] : trip.node != null ? ['на берег', 'с берега'] : g ? [`в «${g.name}»`, `из «${g.name}»`] : ['к соседям', 'от соседей'];
    if (!trip.back && trip.workDays > 0) { road = `${name} ловит рыбу на берегу, есть уже ${bizFmtM(trip.amount)}`; short = `${name} ловит рыбу на берегу`; }
    else if (!trip.back) { road = `${name} идёт ${there} за ${load[2]}`; short = `${name} идёт за ${load[2]}`; }
    else if (trip.amount > 0) { road = `${name} несёт ${back} ${bizFmtM(trip.amount)} ${load[1]}`; short = `${name} несёт ${load[0]}`; }
    else { road = `${name} возвращается ${back} с пустыми руками`; short = `${name} идёт назад ни с чем`; }
  } else if (left <= -BIZ_FEW) return null;
  else if (left > 0) short = `${name} доставляет ${goods}`;
  const deal = left > 0 ? `${name} доставляет ${goods}, уговор ещё на ${bizDays(left)}`
    : trip ? 'уговор закончился, это последний поход' : `уговор закончился: ${name} больше ничего не доставляет`;
  const paid = trip && trip.amount > 0 ? [trip.price > 0 ? `куплено за ${bizFmtM(trip.price)} зерна` : '', trip.pay > 0 ? `за работу получит ${bizFmtM(trip.pay)}` : ''].filter(Boolean).join(', ') : '';
  return { name, road, short, deal, on: left > 0, paid };
}
function bizMarketView(own) {
  const m = own && own.marketOrder;
  if (!m) return null;
  const left = m.until - S.tick, goods = BIZ_OUT[own.kind] || 'товара';
  if (left > 0) return { on: true, text: `партия ${goods} ждёт торга или приезжего купца, ещё ${bizDays(left)}`, short: 'партия ждёт купца' };
  if (left <= -BIZ_FEW) return null;
  return m.filled > 0 ? { on: false, text: `партия продана: ${bizFmtM(m.filled)} ${goods}`, short: 'партия продана' }
    : { on: false, text: 'срок вышел, покупателя не нашлось', short: 'покупателя не нашлось' };
}
function bizStateView(own) {
  if (own.state === 'building') return { tone: 'build', word: 'Строится', why: 'Дело откроется, когда встанет крыша.' };
  if (!own.actions) return null; // of a bought mill or inn the engine does not say whether it stands idle
  if (own.idleWhy) return { tone: 'idle', word: 'Простаивает', why: own.idleWhy };
  return { tone: 'work', word: 'Работает', why: '' };
}
const bizLow = t => { const s = String(t || '').trim(); return s ? s[0].toLowerCase() + s.slice(1) + (/[.!?]$/.test(s) ? '' : '.') : ''; };
function bizFarText(own) {
  const me = typeof heroA === 'function' ? heroA() : null, g = me && S._g.get(me.group);
  const back = (own.actions || []).some(x => x.cmd.args.op === 'return') ? 'Дорога домой открыта.'
    : own.returnWhy ? `Вернуться пока не выйдет: ${bizLow(own.returnWhy)}` : '';
  return `Дело осталось в «${own.village}», а вы живёте ${g && g.home ? `в «${g.name}»` : 'без деревни'}. ${back}`.trim();
}
// the facts of a family business, one line each: [name, text]
function bizFacts(own) {
  const out = [];
  if (!own.actions) return out; // a bought mill or inn keeps no such stock
  const sp = bizSupplyView(own), mk = bizMarketView(own);
  if (own.cash > 0) out.push(['Касса', `${bizFmtM(own.cash)} зерна${own.actions.some(x => x.cmd.args.op === 'collect') ? '' : '. Забрать можно только на месте'}`]);
  else if (own.remote) out.push(['Касса', 'пуста']);
  if (own.kind === 'smokehouse') out.push(['Дрова', own.fuelStock > 0.005 ? `${bizFmtM(own.fuelStock)}, лежат у коптильни` : 'своих нет, топят из общего запаса деревни']);
  if (sp && sp.road) out.push(['В пути', `${sp.road}${sp.paid ? `, ${sp.paid}` : ''}`]);
  if (sp) out.push(['Поставки', sp.deal]);
  else if (BIZ_OUT[own.kind] && own.state !== 'building') out.push(['Поставки', 'уговора ни с кем нет']);
  if (mk) out.push(['Торг', mk.text]);
  return out;
}

/* ----- the orders of a family business: every button is one of actions[], in the engine's own words ----- */
const bizActKey = a => `${a.cmd.args.op}:${a.cmd.args.who ?? ''}`;
// an order already waits for this dawn: a second one would meet other terms and be refused, so the rest wait
function bizActBtn(own, kind, extra, label, cls = '', tip = '') {
  const wait = !!bizDraftFor(own.where.g, own.bid) || BIZ_UI.busy;
  return `<button type="button" class="biz-btn${cls ? ' ' + cls : ''}" data-biz-act="${kind}|${own.where.g}|${esc(own.bid)}|${esc(extra)}"${wait ? ' disabled' : ''}${tip ? ` title="${esc(tip)}"` : ''}>${esc(label)}</button>`;
}
function bizActionsHtml(own) {
  const acts = own.actions || [], men = acts.filter(a => a.cmd.args.op === 'supply' && bizName(a.cmd.args.who));
  const rest = acts.filter(a => !men.includes(a));
  const main = rest.find(a => ['serve', 'batch', 'collect', 'return', 'upkeep'].includes(a.cmd.args.op));
  const up = own.expand ? bizActBtn(own, 'expand', '', `${own.expansion} за ${bizFmtM(own.expand.args.price)} зерна`) : '';
  return `${rest.length || up ? `<div class="biz-acts">${rest.map(a => bizActBtn(own, 'do', bizActKey(a), a.title, a === main ? 'is-main' : '')).join('')}${up}</div>` : ''}
    ${men.length ? `<div class="biz-men"><span>Договориться о поставках на 90 дней, плата за доставленное:</span>${men.map(a => bizActBtn(own, 'do', bizActKey(a), `с ${bizName(a.cmd.args.who, 'instrumental')}`, '', a.title)).join('')}</div>` : ''}`;
}
function bizSellHtml(own) {
  const sell = own.sell ? bizActBtn(own, 'sell', '', `Продать: ${own.sell.name} даёт ${bizFmtM(own.sell.price)} зерна`) : '';
  const exit = own.exit ? bizActBtn(own, 'exit', '', own.exit.title, 'is-danger') : '';
  return sell || exit ? `<div class="biz-acts">${sell}${exit}</div>` : '';
}
function bizSellWhy(own) {
  if (own.sell && own.exit || own.state === 'building') return '';
  if (own.pledged != null && typeof SIM.date === 'function') return `По уговору дело нельзя продать и закрыть до ${SIM.date(own.pledged, S.climate)}.`;
  if (own.supply && own.supply.trip) return 'Пока поставщик в пути, дело нельзя продать или закрыть.';
  if (own.remote && !own.manager) return 'Издалека дело продаёт и закрывает только управляющий, а его там нет.';
  return own.exit ? 'Покупателя на дело сейчас нет.' : '';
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
  if (!L || !S || L.gid !== gid || L.bid !== bid || S.tick - L.t > BIZ_FEW) return null;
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

/* ----- 2. What exactly is being confirmed: read from the view anew, so the words, the price and the command are today's ----- */
const BIZ_SLOT = { buy: 'offer', contest: 'offer', wage: 'mgr', share: 'mgr', release: 'mgr', sell: 'deal', exit: 'deal' };
function bizConfig(gid, bid, kind, extra, fresh) {
  const v = bizView(fresh), own = v.owned.find(x => x.where.g === gid && x.bid === bid), offer = v.offers.find(x => x.where.g === gid && x.bid === bid);
  if (kind === 'buy') return offer && offer.cmd ? {
    cmd: offer.cmd, label: `Выкупить ${offer.kind === 'mill' ? 'мельницу' : 'корчму'} за ${bizFmtM(offer.price)} зерна`,
    warn: [`С вашего запаса спишется ${bizFmtM(offer.price)} зерна в пользу ${bizName(offer.owner, 'genitive') || offer.name}.`, offer.risk] } : null;
  if (kind === 'contest') return offer && offer.contest && offer.contest.cmd ? {
    cmd: offer.contest.cmd, label: offer.contest.title,
    warn: [offer.contest.risk, /год не продавать/i.test(offer.contest.risk || '') ? '' : 'Победитель обязуется год не продавать и не закрывать дело.'] } : null;
  if (!own) return null;
  if (kind === 'wage' || kind === 'share') {
    const h = own.hands.find(x => x.id === +extra);
    return h && h[kind] ? { cmd: h[kind], label: `Нанять ${bizName(h.id, 'accusative') || h.name} ${kind === 'wage' ? 'за плату' : 'за долю'}`, warn: [`Условие: ${h.terms[kind]}.`] } : null;
  }
  if (kind === 'release') return own.release ? { cmd: own.release, label: `Отозвать управляющего (${own.manager?.name || ''})`,
    warn: ['Управляющий перестанет вести дело и освободится для других поручений.', own.remote ? 'Без него дело в чужой деревне встанет.' : '', own.supply ? 'Уговор о поставках тоже закончится.' : ''] } : null;
  if (kind === 'expand') return own.expand ? { cmd: own.expand, label: `${own.expansion} за ${bizFmtM(own.expand.args.price)} зерна`,
    warn: [`${bizFmtM(own.expand.args.price)} зерна перейдут управляющему; дело сможет обслуживать вдвое больше людей.`] } : null;
  const till = own.cash > 0 ? `Остаток кассы вернётся вам: ${bizFmtM(own.cash)} зерна.` : '', far = own.remote ? 'Всё сделает управляющий на месте.' : '';
  if (kind === 'sell') return own.sell && own.sell.cmd ? { cmd: own.sell.cmd, label: `Продать дело: ${own.sell.name} даёт ${bizFmtM(own.sell.price)} зерна`,
    warn: [`Вы получите ${bizFmtM(own.sell.price)} зерна и передадите постройку новому хозяину.`, till, far] } : null;
  if (kind === 'exit') return own.exit && own.exit.cmd ? { cmd: own.exit.cmd, label: own.exit.title,
    warn: ['За саму постройку вы ничего не получите.', own.kind === 'mill' ? 'Мельница перейдёт общине безвозмездно.' : 'Дело закроется навсегда.', till, far] } : null;
  const act = (own.actions || []).find(x => bizActKey(x) === extra);
  if (!act) return null;
  const o = act.cmd.args, who = bizName(o.who), raw = BIZ_RAW[own.kind === 'loom' ? 'wool' : 'freshFood'];
  return { cmd: act.cmd, label: act.title, quick: BIZ_QUICK.has(o.op), warn: {
    procure: [`Вы отдаёте ${bizFmtM(o.price)} зерна за сырьё.`, 'Готовое сразу забирает деревня и платит за него вам.'],
    buyFuel: [`Вы отдаёте ${bizFmtM(o.price)} зерна.`, 'Дрова лягут отдельно у коптильни и пойдут только на копчение.'],
    supply: [own.supply && own.supply.until > S.tick && own.supply.who !== o.who ? `Нынешний уговор с ${bizName(own.supply.who, 'instrumental')} на этом закончится.` : '', `Плата только за то, что ${who} и правда принесёт.`, own.kind === 'smokehouse' ? `Не хватит в деревне улова или дров, ${who} пойдёт за ними к соседям, в лес или на берег. Купленное и работа оплачиваются вашим зерном.` : `Не хватит в деревне ${raw[1]}, ${who} пойдёт к соседям и купит её за ваше зерно.`],
    upkeep: [`Вы отдаёте ${bizFmtM(o.price)} зерна: ${who} получает их за починку. Брёвна берут из общего запаса.`],
    delegate: ['Выручка за вычетом платы будет копиться в кассе при деле, пока вы не вернётесь.'],
    return: [`Вы уходите с нынешнего места и идёте пешком${typeof heroA === 'function' && heroA()?.spouse ? ', семья с вами' : ''}.`, 'Последнее слово за деревней: могут и не принять.']
  }[o.op] || [] };
}
function bizConfirmHtml(gid, bid, slot) {
  const C = BIZ_UI.confirm;
  if (!C || C.gid !== gid || C.bid !== bid || slot && (BIZ_SLOT[C.kind] || 'act') !== slot) return '';
  const q = bizConfig(gid, bid, C.kind, C.extra);
  if (!q) return `<div class="biz-confirm">
    <div class="biz-c-title">Этого уже не сделать: условия изменились.</div>
    <div class="biz-c-acts"><button type="button" class="biz-btn is-ghost" data-biz-cancel>Понятно</button></div>
  </div>`;
  const warn = (q.warn || []).filter(Boolean);
  return `<div class="biz-confirm">
    <div class="biz-c-title">${esc(q.label)}</div>
    ${warn.length ? `<ul class="biz-c-list">${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
    <div class="biz-c-acts">
      <button type="button" class="biz-btn is-main" data-biz-send>Подтвердить</button>
      <button type="button" class="biz-btn is-ghost" data-biz-cancel>Отмена</button>
    </div>
  </div>`;
}
// what became of the last order, or that one waits for dawn
function bizNoteHtml(gid, bid) {
  const fb = bizFeedback(gid, bid), draft = bizDraftFor(gid, bid);
  const off = id => ` <button type="button" class="evlink" data-hero-cancel="${esc(id)}">отменить</button>`;
  return (fb ? `<div class="biz-fb tone-${fb.tone}">${esc(fb.text)}${fb.draft ? off(fb.id) : ''}</div>` : '') +
    (draft && !(fb && fb.draft) ? `<div class="biz-fb tone-wait">Приказ ждёт рассвета.${off(draft.id)}</div>` : '');
}

/* ----- 3. Building Card section: Offer (offers[]) OR Owned business (owned[]) ----- */
function businessBuildSectionHtml(g, b) {
  if (!S || !g || !b || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroBusiness !== 'function') return '';
  const { owned, offers } = bizView();
  const own = owned.find(x => x.where.g === g.id && x.bid === b.id);
  const offer = !own && offers.find(x => x.where.g === g.id && x.bid === b.id);
  const fbHtml = bizNoteHtml(g.id, b.id);

  if (!own && !offer) {
    // Still display last feedback (e.g., lost contest won === false or sold/exited) right on the building card
    return fbHtml ? `<div class="ci-sec biz-sec">
      <h4 class="ci-kicker">Своё дело</h4>
      ${fbHtml}
    </div>` : '';
  }

  /* --- A. Purchase / Contest offer (offers[]) --- */
  if (offer) {
    const ownerLink = S._a && S._a.has(offer.owner) && typeof personBtn === 'function' ? personBtn(offer.owner) : esc(offer.name);
    const rivalLink = offer.rival != null && S._a && S._a.has(offer.rival) && typeof personBtn === 'function' ? personBtn(offer.rival) : '';
    const a = typeof heroA === 'function' ? heroA() : null;
    const stockTxt = a ? bizFmtM(a.wealth) : '';

    return `<div class="ci-sec biz-sec is-offer" data-biz-g="${g.id}" data-biz-id="${esc(b.id)}">
      <h4 class="ci-kicker">Купить дело</h4>
      ${fbHtml}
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
      ${bizConfirmHtml(g.id, b.id, 'offer')}
    </div>`;
  }

  /* --- B. Owned establishment (owned[]) --- */
  const family = !!own.actions, cur = own.current, at = bizStateView(own);
  const sign = v => v > 0.005 ? 'is-up' : v < -0.005 ? 'is-down' : '';
  const facts = bizFacts(own);
  if (own.service) facts.push(['Управляющий может', bizLow(own.service).replace(/\.$/, '')]);
  if (own.expansion) facts.push(['Улучшение', own.expanded ? `${bizLow(own.expansion).replace(/\.$/, '')}: уже сделано` : `${bizLow(own.expansion).replace(/\.$/, '')}: пока нет`]);
  if (own.worn) facts.push(['Состояние', 'постройка изношена, просит починки']);

  const acts = bizActionsHtml(own).trim(), sell = bizSellHtml(own), sellWhy = bizSellWhy(own);
  return `<div class="ci-sec biz-sec is-owned" data-biz-g="${g.id}" data-biz-id="${esc(b.id)}">
    <h4 class="ci-kicker">Ваше дело · ${esc(own.title)}</h4>
    ${own.remote ? `<p class="biz-far">${esc(bizFarText(own))}</p>` : ''}
    ${fbHtml}
    ${at ? `<p class="biz-state is-${at.tone}"><b>${at.word}.</b> ${esc(at.why)}</p>` : ''}
    ${own.state === 'building' || !family && !acts ? '' : `<div class="biz-sub">
      <div class="biz-k-sub">Распоряжения</div>
      ${acts || `<p class="biz-note">${own.idleWhy ? 'Пока дело стоит, распорядиться нечем.' : 'Новых распоряжений сейчас нет, дело идёт своим ходом.'}</p>`}
      ${bizConfirmHtml(g.id, b.id, 'act')}
    </div>`}
    ${facts.length ? `<ul class="biz-facts">${facts.map(([k, v]) => `<li><b>${esc(k)}:</b> ${esc(v)}</li>`).join('')}</ul>` : ''}
    <div class="biz-ledger">
      <span class="biz-stat ${cur ? sign(cur.profit) : ''}"><b>Прибыль за сезон:</b> ${esc(cur ? bizFmtSigned(cur.profit) : 'пока нет')}</span>
      <span class="biz-stat ${sign(own.balance)}"><b>${family ? 'С учётом вложений' : 'С учётом покупки'}:</b> ${esc(bizFmtSigned(own.balance))}</span>
    </div>
    ${cur ? `<p class="biz-breakdown">Выручка ${esc(bizFmtM(cur.receipts))}${cur.extra ? ` + услуги ${esc(bizFmtM(cur.extra))} (${cur.customers} чел.)` : ''}${cur.paid ? `, плата ${esc(bizFmtM(cur.paid))}` : ''}${cur.taken ? `, взято себе ${esc(bizFmtM(cur.taken))}` : ''}${cur.cost ? `, вложено ${esc(bizFmtM(cur.cost))}` : ''}.</p>` : ''}
    ${own.state === 'building' ? '' : bizManagerHtml(own)}
    ${bizBookHtml(own)}
    ${sell || sellWhy ? `<div class="biz-sub">
      <div class="biz-k-sub">Продать или закрыть</div>
      ${sell}
      ${sellWhy ? `<p class="biz-note">${esc(sellWhy)}</p>` : ''}
      ${bizConfirmHtml(g.id, b.id, 'deal')}
    </div>` : ''}
  </div>`;
}

function bizManagerHtml(own) {
  const mgr = own.manager, gid = own.where.g, bid = own.bid;
  const box = body => `<div class="biz-sub"><div class="biz-k-sub">${mgr || !own.hands.length ? 'Управляющий' : 'Нанять управляющего'}</div>${body}${bizConfirmHtml(gid, bid, 'mgr')}</div>`;
  if (mgr) {
    const link = S._a && S._a.has(mgr.id) && typeof personBtn === 'function' ? personBtn(mgr.id) : esc(mgr.name);
    const next = mgr.pay === 'wage' && mgr.nextPay != null ? ` · следующая плата через ${bizDays(Math.max(0, mgr.nextPay - S.tick))}` : '';
    return box(`<p class="biz-mline">${link} · ${esc(mgr.terms)}${next}</p>
      ${own.release ? `<div class="biz-acts">${bizActBtn(own, 'release', '', 'Отозвать управляющего', 'is-ghost')}</div>` : ''}`);
  }
  if (!own.hands.length) return box(`<p class="biz-note">${own.remote ? 'Управляющего нет. Нанять человека можно только на месте.' : 'Нет свободных жителей для найма.'}</p>`);
  const picked = own.hands.find(h => h.id === BIZ_UI.pickHand[bid]) || own.hands[0];
  const opts = own.hands.map(h => `<option value="${h.id}"${h === picked ? ' selected' : ''}>${esc(h.name)} (${bizSkillWord(h.skill)})</option>`).join('');
  return box(`<div class="biz-hire-ctrl"><select class="biz-sel" data-biz-hand="${esc(bid)}" aria-label="Выбрать управляющего">${opts}</select></div>
    <div class="biz-acts">
      ${picked.wage ? bizActBtn(own, 'wage', picked.id, 'За плату', '', picked.terms.wage) : '<span class="biz-unavail">На плату вперёд не хватает зерна</span>'}
      ${picked.share ? bizActBtn(own, 'share', picked.id, 'За долю', 'is-main', picked.terms.share) : ''}
    </div>
    <p class="biz-note">За плату: ${esc(picked.terms.wage)}. За долю: ${esc(picked.terms.share)}.</p>`);
}

// the book belongs to the building: this season, the last one, the whole life of the shop
function bizBookHtml(own) {
  const L = own.lifetime;
  if (!L || own.state === 'building') return '';
  const row = (name, a, b, c) => `<tr><th scope="row">${name}</th>${[a, b, c].map(v => `<td>${esc(bizNum(v))}</td>`).join('')}</tr>`;
  const more = bizBookMore(L);
  return `<div class="biz-sub">
    <div class="biz-k-sub">Книга дела, в мерах</div>
    <table class="biz-book"><thead><tr><td></td><th scope="col">Этот сезон</th><th scope="col">Прошлый</th><th scope="col">Всего</th></tr></thead><tbody>
      ${row('Переработано', own.processedSeason, own.processedLastSeason, L.processed)}
      ${row('Поступило', own.earnedSeason, own.earnedLastSeason, L.earned)}
      ${row('За работу', own.paidSeason, own.paidLastSeason, L.paid)}
    </tbody></table>
    ${more ? `<p class="biz-note">${esc(more)}</p>` : ''}
  </div>`;
}
const bizNum = v => String(Math.round((v || 0) * 100) / 100).replace('.', ',');
function bizBookMore(L) {
  const t = [[L.purchased, 'куплено сырья'], [L.caught, 'поймано на берегу'], [L.fuelBought, 'куплено дров'], [L.fuelGathered, 'собрано дров в лесу'], [L.traded, 'продано соседям'], [L.withdrawn, 'взято из кассы'], [L.lostCargo, 'пропало в дороге']]
    .filter(([v]) => v > 0.005).map(([v, w]) => `${w} ${bizNum(v)}`).join(', ');
  return t ? `За всё время ${t}.` : '';
}

/* ----- 4. Compact Hero Pane shortcut list (quick access to owned shops & offers) ----- */
function bizRenderKey() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroBusiness !== 'function') return '';
  const { owned, offers, lost } = bizView();
  return `${owned.map(o => [o.bid, o.where.g, o.balance, o.manager?.id || 0, o.expanded ? 1 : 0, o.state || '', o.idleWhy || '', o.cash || 0, o.fuelStock || 0, o.returnWhy || '', o.supply ? JSON.stringify(o.supply) : '', o.marketOrder ? JSON.stringify(o.marketOrder) : '', (o.actions || []).map(bizActKey).join('+')].join(':')).join(',')}|${offers.map(o => `${o.bid}:${o.price}`).join(',')}|${lost.length}|${BIZ_UI.rev}`;
}

function heroBusinessHtml() {
  const { owned, offers, lost } = bizView();
  if (!owned.length && !offers.length && !lost.length) return '';
  const ownedRows = owned.map(o => {
    const at = bizStateView(o), sp = bizSupplyView(o), mk = bizMarketView(o), n = (o.actions || []).length;
    const facts = [o.cash > 0 ? `в кассе ${bizFmtM(o.cash)} зерна` : '', o.fuelStock > 0.005 ? `дров ${bizFmtM(o.fuelStock)}` : '', sp ? sp.road || (sp.on ? sp.deal : '') : '', mk ? mk.text : ''].filter(Boolean);
    return `<li class="biz-hrow${o.remote ? ' is-far' : ''}">
    <div class="biz-hmain"><b>${esc(o.title)}</b>${o.remote ? ` <span class="biz-tag">в «${esc(o.village)}»</span>` : ''} <small>${o.manager ? `ведёт ${esc(o.manager.name)}` : 'без управляющего'}</small></div>
    <div class="biz-hnums${at && at.tone === 'idle' ? ' is-idle' : ''}">${at ? `${at.word}${at.tone === 'idle' ? `: ${esc(bizLow(at.why))}` : '.'} ` : ''}Сезон: ${esc(o.current ? bizFmtSigned(o.current.profit) : '0')} · итог: ${esc(bizFmtSigned(o.balance))}</div>
    ${facts.map(t => `<div class="biz-hfact">${esc(t[0].toUpperCase() + t.slice(1))}</div>`).join('')}
    <button type="button" class="biz-btn" data-biz-open="${o.where.g}|${esc(o.bid)}|${Math.round(o.where.x)}|${Math.round(o.where.y)}">Управлять делом${n ? ` · можно сделать: ${n}` : ''}</button>
  </li>`; }).join('');
  const offerRows = offers.map(o => `<li class="biz-hrow is-offer">
    <div class="biz-hmain"><b>${esc(o.title)}</b> <small>хозяин ${esc(o.name)} · ${esc(bizFmtM(o.price))}</small></div>
    <button type="button" class="biz-btn is-main" data-biz-open="${o.where.g}|${esc(o.bid)}|${Math.round(o.where.x)}|${Math.round(o.where.y)}">Посмотреть</button>
  </li>`).join('');
  const heads = [owned.length ? `своих: ${owned.length}` : '', offers.length ? `продаётся: ${offers.length}` : '', lost.length ? `утрачено: ${lost.length}` : ''].filter(Boolean).join(' · ');
  return `<details class="rel hero-biz" open>
    <summary><b>Своё дело</b> <small class="note">${heads}</small></summary>
    <ul class="biz-hlist">${ownedRows}${offerRows}</ul>
    ${lost.length ? `<details class="biz-lost"${BIZ_UI.lostOpen ? ' open' : ''}><summary>Утраченные дела: ${lost.length}</summary>
      <ul class="biz-hlist">${lost.map((x, i) => `<li class="biz-hrow is-lost">${bizLostHtml(x)}
        <button type="button" class="biz-btn is-ghost" data-biz-lost="${i}">Показать место</button></li>`).join('')}</ul></details>` : ''}
  </details>`;
}
// what is left of a shop whose village is gone: where, when, why, and the last lines of its book
function bizLostHtml(x) {
  const T = x.familyBook && x.familyBook.total || { processed: x.processed, earned: x.earned }, more = bizBookMore(T);
  const left = [x.cash > 0 ? `в кассе ${bizFmtM(x.cash)} зерна` : '', x.fuelStock > 0.005 ? `дров ${bizFmtM(x.fuelStock)}` : ''].filter(Boolean).join(', ');
  return `<div class="biz-hmain"><b>${esc(BIZ_LOST_NAME[x.kind] || 'Дело')}</b> <span class="biz-tag">в «${esc(x.village)}»</span>${typeof SIM.date === 'function' ? ` <small>${esc(SIM.date(x.t, S.climate))}</small>` : ''}</div>
    <div class="biz-hnums is-idle">${esc(x.why)}</div>
    <div class="biz-hfact">Переработано ${esc(bizFmtM(T.processed))}, поступило ${esc(bizFmtM(T.earned))} зерна${T.paid > 0 ? `, за работу отдано ${esc(bizFmtM(T.paid))}` : ''}.</div>
    ${more ? `<div class="biz-hfact">${esc(more)}</div>` : ''}
    ${left ? `<div class="biz-hfact">Там осталось: ${esc(left)}.</div>` : ''}`;
}
const BIZ_LOST_NAME = { smokehouse: 'Коптильня', loom: 'Ткацкая мастерская', tavern: 'Корчма', mill: 'Мельница' };

/* ----- 5. Event listeners ----- */
document.addEventListener('change', e => {
  const sel = e.target && e.target.closest && e.target.closest('[data-biz-hand]');
  if (!sel) return;
  BIZ_UI.pickHand[sel.dataset.bizHand] = Number(sel.value);
  BIZ_UI.rev++;
  bizRefreshCard();
});

document.addEventListener('toggle', e => {
  if (e.target && e.target.classList && e.target.classList.contains('biz-lost')) BIZ_UI.lostOpen = e.target.open;
}, true);

function bizFlyTo(x, y) {
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  follow = false; followVillage = directed = null; // the shop may stand in another village: the camera must not run back to the hero
  const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.2);
  if (typeof vt !== 'undefined') vt = { x, y, z };
  if (typeof fly3D === 'function') fly3D(x, y, false, 220);
}

// the engine's own command, untouched, and only if the view still offers it
async function bizSend(gid, bid, q) {
  if (!q || !q.cmd || BIZ_UI.busy) return;
  BIZ_UI.busy = true;
  let view = null, intentId = '';
  try {
    intentId = `h${S.tick}-${++HERO_UI.cmd}-${(S.evId || 0) % 997}`;
    view = await mainRunner.queueIntent({ id: intentId, day: S.tick, revision: 1, ...q.cmd });
  } finally { BIZ_UI.busy = false; }
  BIZ_UI.confirm = null;
  BIZ_UI.rev++;
  if (view) {
    BIZ_UI.last = { id: intentId, gid, bid, label: q.label, t: S.tick };
    (S.heroOrders || (S.heroOrders = [])).push([intentId, q.label]);
    if (S.heroOrders.length > 40) S.heroOrders.shift();
    HERO_UI.msg = `Записано: ${q.label}. Решится на рассвете.`;
  } else {
    HERO_UI.msg = 'Это сейчас не сделать.';
  }
  HERO_UI.msgT = S.tick;
  bizRefreshCard();
  if (typeof heroRender === 'function') heroRender(true);
  if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
}

document.addEventListener('click', async e => {
  const t = e.target && e.target.closest && e.target.closest('[data-biz-open],[data-biz-lost],[data-biz-act],[data-biz-send],[data-biz-cancel]');
  if (!t || t.disabled || !S || typeof heroOn !== 'function' || !heroOn()) return;

  if (t.dataset.bizOpen) {
    const [gidS, bid, xS, yS] = t.dataset.bizOpen.split('|');
    bizFlyTo(+xS, +yS);
    if (typeof selectThing === 'function') selectThing({ kind: 'build', gid: +gidS, bid });
    return;
  }

  if (t.dataset.bizLost !== undefined) {
    const x = bizView().lost[+t.dataset.bizLost];
    if (!x) return;
    document.body.classList.add('drawer-closed');
    bizFlyTo(x.where.x, x.where.y);
    if (typeof SHOP_CARD !== 'undefined' && SHOP_CARD.openLost) SHOP_CARD.openLost(x.bid);
    return;
  }

  if (t.dataset.bizCancel !== undefined) {
    BIZ_UI.confirm = null;
    BIZ_UI.rev++;
    bizRefreshCard();
    return;
  }

  if (t.dataset.bizAct) {
    const [kind, gidS, bid, extra = ''] = t.dataset.bizAct.split('|'), gid = +gidS;
    const q = bizConfig(gid, bid, kind, extra, true);
    if (q && q.quick) { BIZ_UI.confirm = null; await bizSend(gid, bid, q); return; }
    BIZ_UI.confirm = { gid, bid, kind, extra };
    BIZ_UI.rev++;
    bizRefreshCard();
    document.querySelector('#card .biz-confirm')?.scrollIntoView({ block: 'nearest' }); // the card is long: the answer must be in sight
    return;
  }

  if (t.dataset.bizSend !== undefined) {
    const C = BIZ_UI.confirm, q = C && bizConfig(C.gid, C.bid, C.kind, C.extra, true);
    if (!q) { bizRefreshCard(); return; }
    await bizSend(C.gid, C.bid, q);
  }
});
