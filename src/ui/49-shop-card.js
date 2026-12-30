/* ---------- Фаза Б: Компактная 3D-карточка своего дела и постройки (Settlers / Anno) ---------- */
// Pure read-only UI card anchored directly beside a clicked hero business or hero-initiated building on the 3D/2D map.
// Reads SIM.logisticsView(S, g) (when available) + SIM.heroBusiness(S) + g.builds + SIM.builtView(S, g.id, b.id).
// Never mutates S or S.rng; strictly avoids overlapping #campHeroCard, #campTimeDock, #campTop, and other HUD anchors.

const SHOP_CARD = (() => {
  const SHOP_KINDS = new Set(['smokehouse', 'loom', 'tavern', 'mill']);
  let state = null; // { gid, bid }
  let el = null;
  let lastHtml = '';
  let rafOn = false;
  let openedAt = 0;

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
    if (shop && shop.idleWhy) return shop.idleWhy;
    if (b.state === 'ruin' || b.state === 'burned') return 'Постройка разрушена и сейчас не работает.';
    if (b.state === 'building') {
      const cs = typeof SIM !== 'undefined' && typeof SIM.seasonOf === 'function' && SIM.seasonOf(S0.tick, S0.climate) === 0;
      if (g.thin) return 'Стройка стоит: деревня сейчас в голоде.';
      if (cs && (b.prog || 0) < (b.need || 1) * 0.2) return 'Стройка ждёт оттепели: земля промёрзла.';
      return 'Постройка ещё строится — дело начнёт работать, когда встанет крыша.';
    }
    if (b.closed) return 'Дело закрыто.';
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
    const p = shop && Number.isFinite(shop.processedSeason) ? shop.processedSeason
      : Number.isFinite(b.processed) ? b.processed : 0;
    if (b.kind === 'smokehouse') {
      return { lbl: 'Закопчено', val: p > 0.05 ? fmtMeasures(p) : 'пока нет' };
    }
    if (b.kind === 'loom') {
      const clothMade = Number.isFinite(b.made) && b.made > 0 ? b.made : p * 2;
      return { lbl: 'Соткано', val: clothMade > 0.05 ? `${fmtNum(clothMade)} полотна` : 'пока нет' };
    }
    if (b.kind === 'tavern') {
      const c = own?.current?.customers || 0;
      return { lbl: 'За сезон', val: c > 0 ? `${c} гостей` : (p > 0.05 ? fmtMeasures(p) : 'тихо') };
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
    const biz = typeof SIM !== 'undefined' && typeof SIM.heroBusiness === 'function' ? SIM.heroBusiness(S0) : { owned: [], offers: [] };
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
    if (isHeroOwner) ownerTxt = `Ваше дело${yrTxt ? ` · ${yrTxt}` : ''}`;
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

    const idleWhy = buildIdleWhy(S0, g, b, shop);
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
      const earned = shop && Number.isFinite(shop.earnedSeason) ? shop.earnedSeason
        : own?.current ? own.current.profit
          : Number.isFinite(b.earned) ? b.earned : 0;
      const earnCls = earned > 0.005 ? 'is-up' : earned < -0.005 ? 'is-down' : '';
      bodyHtml += `<div class="sc3-stats">
        <div class="sc3-stat"><span>${esc(proc.lbl)}</span><b>${esc(proc.val)}</b></div>
        <div class="sc3-stat ${earnCls}"><span>За сезон</span><b>${esc(fmtEarned(earned))}</b></div>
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
      <div class="sc3-badges"><span class="sc3-st ${stBadge.cls}">${esc(stBadge.txt)}</span></div>
      ${bodyHtml}
      <div class="sc3-acts">
        <button type="button" class="sc3-btn is-main" data-shop-card="manage">${esc(ctaLabel)}</button>
      </div>`;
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

  function placeCard(b) {
    if (!el || el.hidden) return;
    const pt = projectBuilding(b);
    if (!pt) {
      el.style.visibility = 'hidden';
      return;
    }
    el.style.visibility = '';
    const cw = el.offsetWidth || 276;
    const ch = el.offsetHeight || 190;
    const pad = 10;
    const hud = typeof PIN_LAYOUT !== 'undefined' && PIN_LAYOUT.hudRects ? PIN_LAYOUT.hudRects(8) : [];
    const clampX = x => Math.max(pad, Math.min(pt.pw - cw - pad, x));
    const clampY = y => Math.max(pad, Math.min(pt.ph - ch - pad, y));

    const cands = [
      [pt.sx + 22, pt.sy - ch * 0.55],
      [pt.sx - cw - 22, pt.sy - ch * 0.55],
      [pt.sx - cw * 0.5, pt.sy - ch - 22],
      [pt.sx - cw * 0.5, pt.sy + 24],
      [pt.sx + 22, pt.sy - ch - 12],
      [pt.sx - cw - 22, pt.sy - ch - 12],
      [pt.pw * 0.5 - cw * 0.5, pt.ph * 0.42 - ch * 0.5]
    ];

    let best = null;
    for (const [rx, ry] of cands) {
      const x1 = clampX(rx), y1 = clampY(ry);
      const box = { x1, y1, x2: x1 + cw, y2: y1 + ch };
      let area = 0;
      for (const h of hud) area += overlapArea(box, h);
      const distPenalty = Math.hypot((x1 + cw * 0.5) - pt.sx, (y1 + ch * 0.5) - pt.sy) * 0.02;
      const score = area * 100 + distPenalty;
      if (!best || score < best.score) best = { x1, y1, area, score };
      if (area === 0) break;
    }

    el.style.left = `${Math.round(best.x1)}px`;
    el.style.top = `${Math.round(best.y1)}px`;
  }

  function refresh() {
    if (!state) return;
    if (!isCampaignUi()) { close(); return; }
    const modalOpen = document.querySelector('#focus:not([hidden]), #raiseSheet:not([hidden]), .modal-back:not([hidden])');
    if (modalOpen) { close(); return; }
    const g = S._g && S._g.get(state.gid);
    const b = findBuild(g, state.bid);
    if (!g || !b) { close(); return; }
    const box = ensureEl();
    if (!box) return;
    const html = renderHtml(S, g, b);
    if (html !== lastHtml) {
      box.innerHTML = html;
      lastHtml = html;
    }
    box.hidden = false;
    placeCard(b);
  }

  function tick() {
    if (!state) { rafOn = false; return; }
    refresh();
    requestAnimationFrame(tick);
  }

  function open(gid, bid) {
    if (!S || !isCampaignUi()) return false;
    const g = S._g && S._g.get(gid);
    const b = findBuild(g, bid);
    if (!g || !b) return false;
    if (typeof ECONOMY_BAR !== 'undefined' && ECONOMY_BAR.close) ECONOMY_BAR.close();
    state = { gid, bid: b.id };
    openedAt = performance.now();
    lastHtml = '';
    refresh();
    if (!rafOn) {
      rafOn = true;
      requestAnimationFrame(tick);
    }
    return true;
  }

  function tryOpen(gid, bid) {
    if (!S || !isCampaignUi()) return false;
    const g = S._g && S._g.get(gid);
    const b = findBuild(g, bid);
    if (!g || !b || !shouldOpenFor(S, g, b)) return false;
    return open(gid, b.id);
  }

  function close() {
    state = null;
    lastHtml = '';
    if (el) el.hidden = true;
  }

  document.addEventListener('click', ev => {
    const act = ev.target && ev.target.closest && ev.target.closest('[data-shop-card]');
    if (act) {
      ev.stopPropagation();
      const op = act.dataset.shopCard;
      if (op === 'close') { close(); return; }
      if (op === 'manage' && state) {
        const { gid, bid } = state;
        close();
        if (typeof selectThing === 'function') selectThing({ kind: 'build', gid, bid });
        return;
      }
    }
    if (state && el && !el.hidden && performance.now() - openedAt > 220 && !ev.target.closest('#shopCard3D') && !ev.target.closest('[data-bcard]') && !ev.target.closest('#v3lab') && !ev.target.closest('.v3c') && !ev.target.closest('#cv')) {
      close();
    }
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && state) close();
  });

  window.__labShopCard = {
    open,
    close,
    state: () => state ? { ...state, rect: el && !el.hidden ? el.getBoundingClientRect().toJSON() : null } : null
  };

  return { open, tryOpen, close, isOpen: () => !!state, shouldOpenFor };
})();
