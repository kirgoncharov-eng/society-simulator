/* ---------- Фаза Б: Компактная 3D-карточка своего дела и постройки (Settlers / Anno) ---------- */
// Pure read-only UI card anchored directly beside a clicked hero business or hero-initiated building on the 3D/2D map.
// Reads SIM.logisticsView(S, g) (when available) + SIM.heroBusiness(S) + g.builds + SIM.builtView(S, g.id, b.id).
// Never mutates S or S.rng; strictly avoids overlapping #campHeroCard, #campTimeDock, #campTop, and other HUD anchors.
// Q4: your own shop is run from here too. Its facts, orders and questions come from the shared helpers of 49-business.js;
// on a narrow screen the card is a sheet between the top bar and the hero's card; a lost shop has a card at its old place.

const SHOP_CARD = (() => {
  const SHOP_KINDS = new Set(['smokehouse', 'loom', 'tavern', 'mill']);
  let state = null; // { gid, bid } or { lost: bid }; deal: «Продать или закрыть» is unfolded
  let el = null;
  let lastHtml = '';
  let rafOn = false;
  let openedAt = 0, pressAt = 0;
  let htmlAt = 0, htmlKey = '', held = false; // the words are rebuilt at most three times a second and never under a pressed finger
  let spot = 0;                               // the side of the building the card keeps to while it is free

  function findBuild(g, bid) {
    if (!g || !Array.isArray(g.builds)) return null;
    const sb = String(bid);
    return g.builds.find(x => x && (x.id === bid || String(x.id) === sb)) || null;
  }

  function ensureEl() {
    if (el && el.isConnected) return el;
    if (typeof plate === 'undefined' || !plate) return null;
    el = document.createElement('section');
    el.id = 'shopCard3D';
    el.className = 'shop-card3d';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Карточка дела и постройки');
    el.hidden = true;
    el.addEventListener('pointerdown', () => { held = true; });
    plate.appendChild(el);
    return el;
  }

  function isCampaignUi() {
    return !!(S && typeof heroOn === 'function' && heroOn()
      && !document.body.classList.contains('full-ui')
      && !document.body.classList.contains('title-screen')
      && !document.body.classList.contains('camp-setup')
      && !document.body.classList.contains('exp')
      && !document.body.classList.contains('atl'));
  }

  function fmtNum(v) {
    const n = Number(v);
    if (!Number.isFinite(n) || Math.abs(n) < 0.005) return '0';
    const r = Math.round(n * 10) / 10;
    return String(r).replace('.', ',');
  }

  function fmtMeasures(v) {
    if (typeof bizFmtM === 'function') return bizFmtM(v);
    return `${fmtNum(v)} мер`;
  }

  function fmtEarned(v) {
    if (typeof bizFmtSigned === 'function') return bizFmtSigned(v);
    const n = Number(v) || 0;
    if (Math.abs(n) < 0.005) return '0 мер';
    return `${n > 0 ? '+' : '−'}${fmtNum(Math.abs(n))} мер`;
  }

  function findLogisticsShop(S0, g, bid) {
    if (typeof LOGISTICS_LAYER !== 'undefined' && typeof LOGISTICS_LAYER.readView === 'function') {
      const lv = LOGISTICS_LAYER.readView(S0, g);
      if (lv && Array.isArray(lv.shops)) {
        const hit = lv.shops.find(x => x && x.bid === bid);
        if (hit) return hit;
      }
    }
    if (typeof SIM !== 'undefined' && typeof SIM.logisticsView === 'function') {
      try {
        const lv = SIM.logisticsView(S0, g);
        if (lv && Array.isArray(lv.shops)) return lv.shops.find(x => x && x.bid === bid) || null;
      } catch (e) {}
    }
    return null;
  }

  function shouldOpenFor(S0, g, b) {
    if (!S0 || !g || !b || !isCampaignUi()) return false;
    if (b.familyWork) return true;
    const tag = typeof buildingOwnerTag3D === 'function' ? buildingOwnerTag3D(S0, b, g.id) : null;
    if (tag === 'hero' || tag === 'line') return true;
    if (SHOP_KINDS.has(b.kind) && b.owner?.type === 'family') return true;
    if (findLogisticsShop(S0, g, b.id)) return true;
    return false;
  }

  function buildIdleWhy(S0, g, b, shop) {
    if (b.state === 'ruin' || b.state === 'burned') return 'Постройка разрушена и сейчас не работает.';
    if (b.state === 'building') {
      const cs = typeof SIM !== 'undefined' && typeof SIM.seasonOf === 'function' && SIM.seasonOf(S0.tick, S0.climate) === 0;
      if (g.thin) return 'Стройка стоит: деревня сейчас в голоде.';
      if (cs && (b.prog || 0) < (b.need || 1) * 0.2) return 'Стройка ждёт оттепели: земля промёрзла.';
      return 'Постройка ещё строится — дело начнёт работать, когда встанет крыша.';
    }
    if (b.closed) return 'Дело закрыто.';
    if (shop && typeof shop.idleWhy === 'string' && (shop.idleWhy || b.familyWork)) return shop.idleWhy; // the engine knows the shop's own firewood too
    if (b.kind === 'smokehouse') {
      if ((g.wood || 0) < 2) return 'Простаивает: не хватает дров и брёвен для дыма.';
      if ((g.freshFood || 0) < 0.1) return 'Простаивает: в деревне нет свежего улова или мяса на закладку.';
      return '';
    }
    if (b.kind === 'loom') {
      if ((g.wool || 0) < 0.1) return 'Простаивает: нет шерсти для пряжи и полотна.';
      if ((g.grain || 0) < 0.1 || (g.treasury || 0) <= (g.members || []).length) return 'Простаивает: у деревни в обрез зерна на расчёт.';
      return '';
    }
    if (b.kind === 'tavern') {
      if (g.priestRule && S0.faiths?.[g.faith]?.zeal === 'fanatic') return 'Закрыта по запрету жреца.';
      if ((g.grain || 0) < 0.1) return 'Простаивает: нет зерна сварить пиво.';
      return '';
    }
    if (b.kind === 'mill') {
      if ((g.grain || 0) < 0.5 && !(g.fields || []).length) return 'Простаивает: нет зерна на помол.';
      return '';
    }
    if ((b.wear || 0) > 0.72 || b.state === 'worn') return 'Постройка обветшала — просит починки.';
    return '';
  }

  function buildStageWord(b) {
    const k = Math.max(0, Math.min(1, (b.prog || 0) / Math.max(1, b.need || 1)));
    if (k < 0.25) return 'заложено основание';
    if (k < 0.65) return 'ставят сруб';
    if (k < 0.9) return 'подводят под крышу';
    return 'почти готово';
  }

  function processedText(b, shop, own) {
    const p = own && Number.isFinite(own.processedSeason) ? own.processedSeason
      : shop && Number.isFinite(shop.processedSeason) ? shop.processedSeason
        : Number.isFinite(b.processed) ? b.processed : 0;
    if (b.kind === 'smokehouse') {
      return { lbl: 'Закопчено', val: p > 0.05 ? fmtMeasures(p) : 'пока нет' };
    }
    if (b.kind === 'loom') {
      return { lbl: 'Шерсти в дело', val: p > 0.05 ? fmtMeasures(p) : 'пока нет' };
    }
    if (b.kind === 'tavern') {
      const c = own?.current?.customers || 0;
      return { lbl: 'Гостей за сезон', val: c > 0 ? String(c) : 'пока нет' };
    }
    if (b.kind === 'mill') {
      const c = own?.current?.customers || 0;
      return { lbl: 'Помол', val: c > 0 ? `${c} дворов` : (p > 0.05 ? fmtMeasures(p) : 'ждёт зерна') };
    }
    return { lbl: 'Переработка', val: p > 0.05 ? fmtNum(p) : 'пока нет' };
  }

  function commonBenefitLine(S0, g, b) {
    if (b.kind === 'granary') {
      const txt = typeof goodsTxt === 'function' ? goodsTxt(g.treasury, 'food') : fmtMeasures(g.treasury || 0);
      return `В амбаре ${txt} на ${(g.members || []).length} едоков.`;
    }
    if (b.kind === 'bath') return 'Помывка для дворов — жители реже хворают.';
    if (b.kind === 'well') return g.wsrc ? `До воды ${Math.round(g.wd || 0)} шагов${g.dirty > 0.35 ? ' · вода мутная' : ' · чистая'}.` : 'Вода под рукой у дворов.';
    if (b.kind === 'drybarn') return `Сушит снопы с ${(g.fields || []).length} полей — урожай хранится дольше.`;
    if (b.kind === 'market') return 'Соседи привозят товар и вести на торг.';
    if (b.kind === 'workshop') return `Орудий в деревне: ${Math.round(g.tools || 0)} — труд идёт спорее.`;
    if (b.kind === 'pier') return 'Пристань для рыбацких и торговых лодок.';
    if (b.kind === 'larder') return 'Личный амбар: зерно двора под сухой крышей.';
    if (b.kind === 'swing') return 'Качели у двора — радость детям и соседям.';
    const bv = typeof SIM !== 'undefined' && typeof SIM.builtView === 'function' ? SIM.builtView(S0, g.id, b.id) : null;
    if (bv && bv.line) return `${bv.line}.`;
    return '';
  }

  function renderHtml(S0, g, b) {
    const hero = typeof heroA === 'function' ? heroA() : null;
    const isChief = !!(hero && g.leader === hero.id);
    const word = typeof thingWord === 'function' ? thingWord(b.kind) : b.kind;
    const capW = word ? word[0].toUpperCase() + word.slice(1) : 'Постройка';
    const tag = typeof buildingOwnerTag3D === 'function' ? buildingOwnerTag3D(S0, b, g.id) : null;
    const shop = findLogisticsShop(S0, g, b.id);
    const biz = bizView();
    const own = (biz.owned || []).find(x => x.where?.g === g.id && x.bid === b.id) || null;
    const offer = !own ? (biz.offers || []).find(x => x.where?.g === g.id && x.bid === b.id) || null : null;
    const isShop = !!(shop || own || offer || b.familyWork || SHOP_KINDS.has(b.kind));
    const isHeroOwner = !!(hero && ((b.owner?.type === 'family' && b.owner.id === hero.id) || shop?.isHero || own));

    const title = isHeroOwner || tag === 'hero'
      ? `★ ${typeof heroOwnBuildingWord3D === 'function' ? heroOwnBuildingWord3D(word) : capW}`
      : tag === 'line'
        ? `★ ${capW} рода`
        : (shop?.name || capW);

    const yrB = b.built != null ? Math.floor(b.built / 360) : null;
    const yrTxt = b.state === 'building' ? 'строится' : yrB != null ? `с г. ${yrB}` : '';
    let ownerTxt = '';
    if (own && own.remote) ownerTxt = `Ваше дело в «${own.village}»`;
    else if (isHeroOwner) ownerTxt = `Ваше дело${yrTxt ? ` · ${yrTxt}` : ''}`;
    else if (tag === 'hero') ownerTxt = `${isChief && b.approvedBy === hero?.id ? 'По вашему приказу' : 'По вашему почину'} · общее${yrTxt ? ` · ${yrTxt}` : ''}`;
    else if (tag === 'line') {
      const who = typeof personNameAndVerb3D === 'function' ? personNameAndVerb3D(S0, b.approvedBy || b.owner?.id) : null;
      ownerTxt = `${who ? `Дело рода (${who.name})` : 'Постройка вашего рода'}${yrTxt ? ` · ${yrTxt}` : ''}`;
    } else if (b.owner?.type === 'family') {
      const o = S0._a && S0._a.get(b.owner.id);
      ownerTxt = `${o ? `Хозяин: ${o.name}` : 'Частное дело'}${yrTxt ? ` · ${yrTxt}` : ''}`;
    } else {
      ownerTxt = `Общее, «${g.name}»${yrTxt ? ` · ${yrTxt}` : ''}`;
    }

    const idleWhy = own && own.actions && own.state !== 'building' ? own.idleWhy : buildIdleWhy(S0, g, b, shop);
    let stBadge = { cls: 'is-work', txt: 'Работает' };
    if (b.state === 'building' || shop?.state === 'building') stBadge = { cls: 'is-build', txt: 'Строится' };
    else if (b.state === 'ruin' || b.state === 'burned' || b.closed) stBadge = { cls: 'is-idle', txt: b.closed ? 'Закрыто' : 'Разрушена' };
    else if (idleWhy && isShop) stBadge = { cls: 'is-idle', txt: 'Простаивает' };
    else if ((b.wear || 0) > 0.72 || b.state === 'worn') stBadge = { cls: 'is-build', txt: 'Обветшала' };
    else if (!isShop) stBadge = { cls: 'is-calm', txt: 'Стоит' };

    let bodyHtml = '';
    if (b.state === 'building') {
      const pct = Math.max(4, Math.min(100, Math.round(100 * (b.prog || 0) / Math.max(1, b.need || 1))));
      bodyHtml += `<span class="sc3-bar"><i style="width:${pct}%"></i></span>`;
      bodyHtml += `<p class="sc3-line"><b>Ход стройки:</b> ${esc(buildStageWord(b))}</p>`;
    } else if (isShop) {
      const proc = processedText(b, shop, own);
      const earned = own ? own.current?.profit || 0 : shop && Number.isFinite(shop.earnedSeason) ? shop.earnedSeason
        : own?.current ? own.current.profit
          : Number.isFinite(b.earned) ? b.earned : 0;
      const earnCls = earned > 0.005 ? 'is-up' : earned < -0.005 ? 'is-down' : '';
      bodyHtml += `<div class="sc3-stats">
        <div class="sc3-stat"><span>${esc(proc.lbl)}</span><b>${esc(proc.val)}</b></div>
        <div class="sc3-stat ${earnCls}"><span>${own ? 'Прибыль за сезон' : 'За сезон'}</span><b>${esc(fmtEarned(earned))}</b></div>
        ${own && own.actions && (own.remote || own.cash > 0) ? `<div class="sc3-stat"><span>Касса</span><b>${own.cash > 0 ? esc(fmtMeasures(own.cash)) : 'пуста'}</b></div>` : ''}
        ${own && own.actions && own.kind === 'smokehouse' ? `<div class="sc3-stat"><span>Свои дрова</span><b>${own.fuelStock > 0.005 ? esc(fmtMeasures(own.fuelStock)) : 'нет'}</b></div>` : ''}
      </div>`;
    } else {
      const ben = commonBenefitLine(S0, g, b);
      if (ben) bodyHtml += `<p class="sc3-line">${esc(ben)}</p>`;
    }

    // Who manages / works here
    const mgrName = shop?.managerName || own?.manager?.name || '';
    const jobs = (typeof WORK_AT !== 'undefined' && WORK_AT[b.kind]) || [];
    const workers = (g.members || []).map(id => S0._a && S0._a.get(id)).filter(a => a && jobs.includes(a.job));
    if (mgrName) {
      bodyHtml += `<p class="sc3-line"><b>Управляет:</b> ${esc(mgrName)}${own?.manager?.terms ? ` (${esc(own.manager.terms)})` : ''}</p>`;
    } else if (workers.length) {
      const names = workers.slice(0, 3).map(a => a.name).join(', ') + (workers.length > 3 ? ` и ещё ${workers.length - 3}` : '');
      bodyHtml += `<p class="sc3-line"><b>Трудятся:</b> ${esc(names)}</p>`;
    } else if (isHeroOwner && isShop && b.state !== 'building') {
      bodyHtml += `<p class="sc3-line"><b>Ведение:</b> ведёте сами</p>`;
    } else if (b.owner?.type === 'family' && !isHeroOwner && S0._a && S0._a.get(b.owner.id)) {
      bodyHtml += `<p class="sc3-line"><b>Ведение:</b> ${esc(S0._a.get(b.owner.id).name)}</p>`;
    }

    if (idleWhy) {
      bodyHtml += `<p class="sc3-idle">${esc(idleWhy)}</p>`;
    }
    if (own) bodyHtml += ownHtml(g, b, own);
    else bodyHtml += bizNoteHtml(g.id, b.id);

    const ctaLabel = (own || isHeroOwner && isShop) ? 'Управлять делом'
      : offer ? 'Посмотреть торг'
        : 'Открыть карточку';

    return `<div class="sc3-hd">
        <div class="sc3-title-wrap">
          <h4 class="sc3-title">${esc(title)}</h4>
          <p class="sc3-owner">${esc(ownerTxt)}</p>
        </div>
        <button type="button" class="sc3-x" data-shop-card="close" aria-label="Закрыть">×</button>
      </div>
      <div class="sc3-body">
      <div class="sc3-badges"><span class="sc3-st ${stBadge.cls}">${esc(stBadge.txt)}</span>${own && own.remote ? '<span class="sc3-st is-calm">Далеко от вас</span>' : ''}</div>
      ${bodyHtml}
      </div>
      <div class="sc3-acts">
        <button type="button" class="sc3-btn is-main" data-shop-card="manage">${esc(ctaLabel)}</button>
      </div>`;
  }

  // what only the owner sees: the road, the bargains, the last order, and the orders themselves (or the one being confirmed)
  function ownHtml(g, b, own) {
    const facts = bizFacts(own).filter(([k]) => k !== 'Касса' && k !== 'Дрова');
    const acts = bizActionsHtml(own).trim(), sell = bizSellHtml(own), why = bizSellWhy(own);
    const ask = bizConfirmHtml(g.id, b.id);
    return `${own.remote ? `<p class="biz-far">${esc(bizFarText(own))}</p>` : ''}
      ${facts.map(([k, v]) => `<p class="sc3-line"><b>${esc(k)}:</b> ${esc(v)}</p>`).join('')}
      ${bizNoteHtml(g.id, b.id)}
      ${ask || `${acts}
      ${sell || why ? `<button type="button" class="sc3-fold" data-shop-card="deal" aria-expanded="${!!state?.deal}">Продать или закрыть</button>${state?.deal ? `<div class="sc3-deal">${sell}${why ? `<p class="biz-note">${esc(why)}</p>` : ''}</div>` : ''}` : ''}`}`;
  }

  function lostHtml(x) {
    return `<div class="sc3-hd">
        <div class="sc3-title-wrap">
          <h4 class="sc3-title">Здесь было ваше дело</h4>
          <p class="sc3-owner">Деревни «${esc(x.village)}» больше нет</p>
        </div>
        <button type="button" class="sc3-x" data-shop-card="close" aria-label="Закрыть">×</button>
      </div>
      <div class="sc3-body sc3-lost">${bizLostHtml(x)}</div>`;
  }

  function projectBuilding(b) {
    if (!plate || !b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return null;
    const pw = plate.clientWidth, ph = plate.clientHeight;
    if (pw < 80 || ph < 80) return null;
    if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
      const y = (typeof gh === 'function' ? Math.max(0, gh(b.x, b.y)) : 0) + 9.5;
      const v = new THREE.Vector3(b.x, y, b.y).project(V3.cam);
      if (v.z > 1) return null;
      return { sx: (v.x + 1) * 0.5 * pw, sy: (1 - v.y) * 0.5 * ph, pw, ph };
    }
    if (typeof cv !== 'undefined' && cv && typeof T !== 'undefined') {
      const r = cv.getBoundingClientRect();
      const k = cv.width / Math.max(1, r.width);
      return { sx: (b.x * T.k + T.ox) / k, sy: (b.y * T.k + T.oy) / k, pw, ph };
    }
    return { sx: pw * 0.5, sy: ph * 0.45, pw, ph };
  }

  function overlapArea(a, b) {
    const ix = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    const iy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
    return ix > 0 && iy > 0 ? ix * iy : 0;
  }

  // everything of the screen's own that the card must not lie on
  let wallsAt = 0, walls = [];
  function obstacles() {
    const now = performance.now();
    if (now - wallsAt < 120 && walls.length) return walls;
    wallsAt = now;
    walls = (typeof PIN_LAYOUT !== 'undefined' && PIN_LAYOUT.hudRects ? PIN_LAYOUT.hudRects(8) : []).slice();
    const pr = plate.getBoundingClientRect();
    for (const q of document.querySelectorAll('#raiseBtn,#campEconomy,[data-stroll]')) {
      const r = q.getBoundingClientRect();
      if (r.width > 2 && r.height > 2 && getComputedStyle(q).visibility !== 'hidden') walls.push({ x1: r.left - pr.left - 8, y1: r.top - pr.top - 8, x2: r.right - pr.left + 8, y2: r.bottom - pr.top + 8 });
    }
    return walls;
  }
  const isSheet = () => innerWidth <= 900;
  // a mark of the map that would stick out from under the card waits until the card is gone
  let underAt = 0;
  function hideUnder(on) {
    const now = performance.now();
    if (on && now - underAt < 100) return;
    underAt = now;
    const c = on && el.style.visibility !== 'hidden' ? el.getBoundingClientRect() : null;
    for (const q of document.querySelectorAll(on ? '.raise-say,.scene-pin,.chance-pin,.oath-pin,#dayScenePins>*,.vm-tag,.swan-pin,#v3lab>*,[data-under-card]' : '[data-under-card]')) {
      const r = c && q.getBoundingClientRect();
      q.toggleAttribute('data-under-card', !!r && r.width > 1 && r.left < c.right + 4 && r.right > c.left - 4 && r.top < c.bottom + 4 && r.bottom > c.top - 4);
    }
  }

  function placeCard(b) {
    if (!el || el.hidden) return;
    const sheet = isSheet();
    el.classList.toggle('is-sheet', sheet);
    document.body.classList.toggle('shop-card-on', sheet);
    const pw = plate.clientWidth, ph = plate.clientHeight, pad = 10;
    const hud = obstacles();
    if (sheet) {
      // between the top bar and whatever stands at the bottom
      let top = pad, bottom = ph - pad;
      for (const h of hud) {
        if ((h.y1 + h.y2) * 0.5 < ph * 0.4) top = Math.max(top, h.y2);
        else bottom = Math.min(bottom, h.y1);
      }
      el.style.visibility = '';
      el.style.maxHeight = `${Math.max(150, Math.floor(bottom - top))}px`;
      el.style.left = `${Math.round((pw - el.offsetWidth) * 0.5)}px`;
      el.style.top = `${Math.round(Math.max(top, bottom - el.offsetHeight))}px`;
      return;
    }
    const pt = projectBuilding(b);
    if (!pt) {
      el.style.visibility = 'hidden';
      return;
    }
    el.style.visibility = '';
    const over = box => hud.reduce((n, h) => n + overlapArea(box, h), 0);
    const cw = el.offsetWidth || 292;
    const fit = ch => {
      const clampX = x => Math.max(pad, Math.min(pw - cw - pad, x));
      const clampY = y => Math.max(pad, Math.min(ph - ch - pad, y));
      const at = (x, y) => { const x1 = clampX(x), y1 = clampY(y); return { x1, y1, area: over({ x1, y1, x2: x1 + cw, y2: y1 + ch }) }; };
      const cands = [
        [pt.sx + 22, pt.sy - ch * 0.55],
        [pt.sx - cw - 22, pt.sy - ch * 0.55],
        [pt.sx - cw * 0.5, pt.sy - ch - 22],
        [pt.sx - cw * 0.5, pt.sy + 24],
        [pt.sx + 22, pt.sy - ch - 12],
        [pt.sx - cw - 22, pt.sy - ch - 12]
      ];
      if (spot < cands.length) { const q = at(...cands[spot]); if (!q.area) return q; }
      for (let i = 0; i < cands.length; i++) { const q = at(...cands[i]); if (!q.area) { spot = i; return q; } }
      // no side of the building is free: the nearest free place on the screen
      let best = null;
      for (let y = pad; y <= ph - ch - pad; y += 16) for (let x = pad; x <= pw - cw - pad; x += 24) {
        const d = Math.hypot(x + cw * 0.5 - pt.sx, y + ch * 0.5 - pt.sy);
        if (best && d >= best.d) continue;
        if (!over({ x1: x, y1: y, x2: x + cw, y2: y + ch })) best = { x1: x, y1: y, area: 0, d };
      }
      return best;
    };
    const full = Math.min(ph - pad * 2, fullHeight());
    let q = null, ch = full;
    for (; ch >= 170 && !(q = fit(ch)); ch -= 16);
    if (!q) { ch = Math.min(full, 170); q = { x1: Math.round((pw - cw) * 0.5), y1: pad }; }
    el.style.maxHeight = `${Math.round(ch)}px`;
    el.style.left = `${Math.round(q.x1)}px`;
    el.style.top = `${Math.round(q.y1)}px`;
  }
  // the height the card would like: what is scrolled away in its middle counts too
  function fullHeight() {
    const body = el.querySelector('.sc3-body');
    return el.offsetHeight + (body ? body.scrollHeight - body.clientHeight : 0);
  }

  function refresh(force) {
    if (!state) return;
    if (!isCampaignUi()) { close(); return; }
    const modalOpen = document.querySelector('#focus:not([hidden]), #raiseSheet:not([hidden]), .modal-back:not([hidden])');
    if (modalOpen) { close(); return; }
    const lost = state.lost ? bizView().lost.find(x => x.bid === state.lost) : null;
    const g = lost ? null : S._g && S._g.get(state.gid);
    const b = lost ? null : findBuild(g, state.bid);
    if (!lost && (!g || !b)) { close(); return; }
    const box = ensureEl();
    if (!box) return;
    const now = performance.now(), key = [S.seed, S.tick, BIZ_UI.rev, BIZ_UI.busy, (S.dayIntents || []).map(d => d.status).join()].join('|');
    if (force || !held && (key !== htmlKey || now - htmlAt > 320)) {
      htmlKey = key; htmlAt = now;
      const html = lost ? lostHtml(lost) : renderHtml(S, g, b);
      if (html !== lastHtml) {
        const y = box.querySelector('.sc3-body')?.scrollTop || 0;
        box.innerHTML = html;
        lastHtml = html;
        const body = box.querySelector('.sc3-body');
        if (body) body.scrollTop = y;
        box.hidden = false;
        placeCard(lost ? lost.where : b);
        box.querySelector('.biz-confirm')?.scrollIntoView({ block: 'nearest' });
        return;
      }
    }
    box.hidden = false;
    placeCard(lost ? lost.where : b);
    hideUnder(true);
  }

  function tick() {
    if (!state) { rafOn = false; return; }
    refresh();
    requestAnimationFrame(tick);
  }

  function show(next) {
    if (typeof ECONOMY_BAR !== 'undefined' && ECONOMY_BAR.close) ECONOMY_BAR.close();
    if (isSheet() && !document.querySelector('#cardbox .empty')) $('cardx')?.click(); // on a narrow screen the big card stands in the same place
    state = next;
    openedAt = performance.now();
    lastHtml = '';
    spot = 0;
    held = false;
    wallsAt = 0;
    refresh(true);
    if (!rafOn) {
      rafOn = true;
      requestAnimationFrame(tick);
    }
    return true;
  }

  function open(gid, bid) {
    if (!S || !isCampaignUi()) return false;
    const g = S._g && S._g.get(gid);
    const b = findBuild(g, bid);
    return g && b ? show({ gid, bid: b.id }) : false;
  }

  function openLost(bid) {
    return S && isCampaignUi() && bizView().lost.some(x => x.bid === bid) ? show({ lost: bid }) : false;
  }

  function tryOpen(gid, bid) {
    if (!S || !isCampaignUi()) return false;
    const g = S._g && S._g.get(gid);
    const b = findBuild(g, bid);
    if (!g || !b || !shouldOpenFor(S, g, b)) return false;
    return open(gid, b.id);
  }

  function close() {
    if (state && BIZ_UI.confirm && BIZ_UI.confirm.bid === state.bid) BIZ_UI.confirm = null; // a question asked here is not asked elsewhere
    state = null;
    lastHtml = '';
    document.body.classList.remove('shop-card-on');
    hideUnder(false);
    if (el) el.hidden = true;
  }

  document.addEventListener('click', ev => {
    const act = ev.target && ev.target.closest && ev.target.closest('[data-shop-card]');
    if (act) {
      ev.stopPropagation();
      const op = act.dataset.shopCard;
      if (op === 'close') { close(); return; }
      if (op === 'deal' && state) { state.deal = !state.deal; refresh(true); if (state.deal) el.querySelector('.sc3-deal')?.scrollIntoView({ block: 'nearest' }); return; }
      if (op === 'manage' && state) {
        const { gid, bid } = state;
        close();
        if (typeof selectThing === 'function') selectThing({ kind: 'build', gid, bid });
        return;
      }
    }
    if (state && el && !el.hidden && performance.now() - openedAt > 220 && (!ev.detail || pressAt > openedAt) /* the press that opened the card does not close it */ && !ev.composedPath().includes(el) /* an order redraws the card before this runs */ && !ev.target.closest('[data-bcard]') && !ev.target.closest('#v3lab') && !ev.target.closest('.v3c') && !ev.target.closest('#cv')) {
      close();
    }
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && state) close();
  });

  window.addEventListener('pointerdown', () => { pressAt = performance.now(); }, true);
  for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, () => { held = false; }, true);

  window.__labShopCard = {
    open,
    openLost,
    close,
    state: () => state ? { ...state, rect: el && !el.hidden ? el.getBoundingClientRect().toJSON() : null } : null
  };

  return { open, openLost, tryOpen, close, refresh, isOpen: () => !!state, shouldOpenFor };
})();
