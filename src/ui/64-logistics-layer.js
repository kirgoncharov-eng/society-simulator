/* ---------- Фаза Б: Мягкий слой потоков хозяйства в 3D (Settlers / Anno) ---------- */
// Toggleable (OFF by default) parchment-cartographic overlay showing active village resource flows
// (timber/fuel, fields → granary, catch → smokehouse, wool → loom, stone → workshop, trade → market/neighbor)
// and a soft spatial marker for the village's main bottleneck.
// Supports Codex's SIM.logisticsView(S, g) contract with a strict read-only fallback over g & S.
// Zero WebGL draw calls added (screen-projected 3D terrain-following SVG arcs + overlap-free parchment pills).

const LOGISTICS_LAYER = (() => {
  let enabled = false;
  let wrap = null;
  let svg = null;
  let labs = null;
  let rafOn = false;
  let lastFrameAt = 0;
  let cacheKey = '';
  let cachedView = null;
  let lastBn = null;

  // Warm natural «Сто зим» palette (no neon)
  const KIND_STYLE = {
    wood:  { color: '#8b5a2b', name: 'Лес' },
    food:  { color: '#c48f2a', name: 'Хлеб' },
    fish:  { color: '#39788a', name: 'Улов' },
    wool:  { color: '#6b7f52', name: 'Шерсть' },
    cloth: { color: '#7d6c92', name: 'Ткань' },
    tools: { color: '#5c6670', name: 'Орудия' },
    trade: { color: '#b57822', name: 'Торг' }
  };

  const SHOP_KINDS = new Set(['smokehouse', 'loom', 'tavern', 'mill']);

  function isCampaignUi() {
    return !!(S && typeof heroOn === 'function' && heroOn()
      && !document.body.classList.contains('full-ui')
      && !document.body.classList.contains('title-screen')
      && !document.body.classList.contains('camp-setup')
      && !document.body.classList.contains('exp')
      && !document.body.classList.contains('atl')
      && !document.body.classList.contains('stage-on')
      && !document.body.classList.contains('stroll-on')
      && !document.body.classList.contains('winter-on')
      && !document.body.classList.contains('woo-town'));
  }

  function cellPt(c) {
    if (c == null || !Number.isFinite(c)) return null;
    const N = (typeof SIM !== 'undefined' && SIM.N) || 50;
    const W = (typeof SIM !== 'undefined' && SIM.WORLD) || 1000;
    const cs = W / N;
    return { x: (c % N + 0.5) * cs, y: (Math.floor(c / N) + 0.5) * cs };
  }

  function findLiveBuild(g, kinds) {
    const set = Array.isArray(kinds) ? kinds : [kinds];
    for (const k of set) {
      const b = (g.builds || []).find(x => x && x.kind === k && x.state !== 'ruin' && x.state !== 'burned' && !x.closed && Number.isFinite(x.x) && Number.isFinite(x.y));
      if (b) return b;
    }
    return null;
  }

  function countWorkers(S0, g, jobs) {
    let n = 0;
    for (const id of g.members || []) {
      const m = S0._a && S0._a.get(id);
      if (m && jobs.includes(m.job)) n++;
    }
    return n;
  }

  function clampFarPoint(origin, target, maxDist = 220) {
    const dx = target.x - origin.x, dy = target.y - origin.y;
    const d = Math.hypot(dx, dy);
    if (d <= maxDist || d < 1) return { x: target.x, y: target.y };
    const k = maxDist / d;
    return { x: origin.x + dx * k, y: origin.y + dy * k };
  }

  function buildFallbackShops(S0, g) {
    const hero = typeof heroA === 'function' ? heroA() : null;
    const biz = typeof SIM !== 'undefined' && typeof SIM.heroBusiness === 'function' ? SIM.heroBusiness(S0) : { owned: [] };
    const ownedMap = new Map((biz.owned || []).filter(o => o.where?.g === g.id).map(o => [o.bid, o]));
    const shops = [];
    for (const b of g.builds || []) {
      if (!b || b.state === 'ruin' || b.state === 'burned' || b.closed) continue;
      if (!b.familyWork && !(SHOP_KINDS.has(b.kind) && b.owner?.type === 'family')) continue;
      const own = ownedMap.get(b.id) || null;
      const isHero = !!(hero && (b.owner?.id === hero.id || own));
      let idleWhy = '';
      if (b.state === 'building') idleWhy = 'Ещё строится.';
      else if (b.kind === 'smokehouse') {
        if ((g.wood || 0) < 2) idleWhy = 'Не хватает дров и брёвен для дыма.';
        else if ((g.freshFood || 0) < 0.1) idleWhy = 'Нет свежего улова или дичи на закладку.';
      } else if (b.kind === 'loom') {
        if ((g.wool || 0) < 0.1) idleWhy = 'Нет шерсти для пряжи.';
        else if ((g.grain || 0) < 0.1 || (g.treasury || 0) <= (g.members || []).length) idleWhy = 'У деревни в обрез зерна на расчёт.';
      } else if (b.kind === 'tavern') {
        if ((g.grain || 0) < 0.1) idleWhy = 'Нет зерна сварить пиво.';
      }
      const word = typeof thingWord === 'function' ? thingWord(b.kind) : b.kind;
      shops.push({
        bid: b.id,
        kind: b.kind,
        name: own?.title || (word ? word[0].toUpperCase() + word.slice(1) : b.kind),
        x: b.x,
        y: b.y,
        ownerId: b.owner?.id ?? null,
        isHero,
        state: b.state || 'standing',
        processedSeason: Number.isFinite(b.processed) ? b.processed : 0,
        earnedSeason: own?.current ? own.current.profit : (Number.isFinite(b.earned) ? b.earned : 0),
        managerName: own?.manager?.name || '',
        idleWhy
      });
    }
    return shops;
  }

  function buildFallbackView(S0, g) {
    if (!S0 || !g || !g.home) return { flows: [], shops: [], bottleneck: null };
    const home = { x: g.home.x, y: g.home.y, label: g.name || 'Деревня' };
    const flows = [];

    const granary = findLiveBuild(g, 'granary');
    const drybarn = findLiveBuild(g, 'drybarn');
    const mill = findLiveBuild(g, 'mill');
    const smokehouse = findLiveBuild(g, 'smokehouse');
    const saltern = findLiveBuild(g, 'saltern');
    const loom = findLiveBuild(g, 'loom');
    const workshop = findLiveBuild(g, 'workshop');
    const smithy = findLiveBuild(g, ['smithy', 'bloomery']);
    const market = findLiveBuild(g, 'market');
    const pier = findLiveBuild(g, 'pier');
    const shepherdHut = findLiveBuild(g, 'shepherdHut');

    const pushFlow = (kind, from, to, workers, active, note) => {
      if (!from || !to || !Number.isFinite(from.x) || !Number.isFinite(from.y) || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return;
      if (Math.hypot(to.x - from.x, to.y - from.y) < 10) return;
      flows.push({ kind, from, to, workers: Math.max(0, Math.round(workers || 0)), active: !!active, note: note || '' });
    };

    // 1. Wood / fuel: forest cell -> active site or village center
    const woodPt = cellPt(g.woodCell != null ? g.woodCell : g.fuelCell);
    if (woodPt) {
      const sitePt = g.site && Number.isFinite(g.site.x) && Number.isFinite(g.site.y)
        ? { x: g.site.x, y: g.site.y, label: 'Стройка' }
        : home;
      const woodW = countWorkers(S0, g, ['wood', 'build', 'haul']);
      const woodLbl = sitePt === home ? 'Брёвна и дрова' : 'Брёвна → стройка';
      pushFlow('wood', { ...woodPt, label: 'Лесосека' }, sitePt, woodW, woodW > 0 || !!g.site || (g.wood || 0) > 0, woodLbl);
    }

    // 2. Food: nearest active field -> granary / drybarn / mill / home
    const fields = (g.fields || []).filter(f => f && Number.isFinite(f.x) && Number.isFinite(f.y));
    if (fields.length) {
      const bestF = fields.reduce((a, b) => Math.hypot(a.x - home.x, a.y - home.y) <= Math.hypot(b.x - home.x, b.y - home.y) ? a : b);
      const destB = granary || drybarn || mill;
      const dest = destB ? { x: destB.x, y: destB.y, label: granary ? 'Амбар' : drybarn ? 'Овин' : 'Мельница' } : home;
      const farmW = countWorkers(S0, g, ['farm']);
      const season = typeof SIM !== 'undefined' && typeof SIM.seasonOf === 'function' ? SIM.seasonOf(S0.tick, S0.climate) : 1;
      pushFlow('food', { x: bestF.x, y: bestF.y, label: 'Поля' }, dest, farmW, farmW > 0 || season !== 0,
        destB ? `Поля → ${dest.label.toLowerCase()}` : 'Поля → деревня');
    }

    // 3. Fish / catch: pier or shore landing -> smokehouse or home
    const fishSrc = pier
      ? { x: pier.x, y: pier.y, label: 'Пристань' }
      : g.landing && Number.isFinite(g.landing.x)
        ? { x: g.landing.x, y: g.landing.y, label: 'Берег' }
        : null;
    if (fishSrc && (pier || smokehouse || (g.fboats || 0) > 0 || (g.freshFood || 0) > 0.2)) {
      const fishDest = smokehouse ? { x: smokehouse.x, y: smokehouse.y, label: 'Коптильня' } : home;
      const fishW = countWorkers(S0, g, ['fish']);
      pushFlow('fish', fishSrc, fishDest, fishW, fishW > 0 || (g.freshFood || 0) > 0.2,
        smokehouse ? 'Улов → коптильня' : 'Улов → деревня');
    }

    // 4. Wool / cloth: pasture or shepherd hut -> loom (or pasture -> village)
    const flock = (g.sheep || 0) + (g.goats || 0);
    const woolSrc = shepherdHut
      ? { x: shepherdHut.x, y: shepherdHut.y, label: 'Заимка' }
      : g.pasture && Number.isFinite(g.pasture.x)
        ? { x: g.pasture.x, y: g.pasture.y, label: 'Выпас' }
        : (loom && (g.wool || 0) > 0 ? home : null);
    if (woolSrc && (loom || flock >= 2 || (g.wool || 0) > 0.2)) {
      const woolDest = loom ? { x: loom.x, y: loom.y, label: 'Ткацкая' } : home;
      const herdW = countWorkers(S0, g, ['herd', 'hay']);
      pushFlow(loom ? 'wool' : 'cloth', woolSrc, woolDest, herdW, herdW > 0 || (g.wool || 0) > 0.2,
        loom ? 'Шерсть → ткацкая' : 'Скот и шерсть');
    }

    // 5. Stone / tools: stone hill -> workshop / smithy / home
    const stonePt = cellPt(g.stoneCell);
    if (stonePt && (workshop || smithy || (g.stone || 0) > 0.5)) {
      const toolDest = workshop
        ? { x: workshop.x, y: workshop.y, label: 'Мастерская' }
        : smithy
          ? { x: smithy.x, y: smithy.y, label: 'Кузня' }
          : home;
      const toolW = countWorkers(S0, g, ['stone', 'craft', 'forgeIron']);
      pushFlow('tools', { ...stonePt, label: 'Камень' }, toolDest, toolW, toolW > 0 || (g.tools || 0) > 0,
        workshop ? 'Камень → мастерская' : smithy ? 'Руда → кузня' : 'Камень → деревня');
    }

    // 6. Trade: village -> market or trading neighbor
    const tradeW = countWorkers(S0, g, ['trade']);
    if (market) {
      pushFlow('trade', home, { x: market.x, y: market.y, label: 'Торговый ряд' }, tradeW, true, 'Деревня → торговый ряд');
    }
    const tradeWay = (S0.ways || []).find(w => w && (w.a === g.id || w.b === g.id) && w.kind !== 'robber');
    if (tradeWay) {
      const otherId = tradeWay.a === g.id ? tradeWay.b : tradeWay.a;
      const other = S0._g && S0._g.get(otherId);
      if (other && other.home && !other.dead) {
        const fromPt = market ? { x: market.x, y: market.y, label: 'Торг' } : home;
        const toPt = clampFarPoint(fromPt, other.home, 230);
        pushFlow('trade', fromPt, { ...toPt, label: `«${other.name}»` }, tradeW, tradeW > 0 || (tradeWay.uses || 0) > 0, `Торг с «${other.name}»`);
      }
    }

    // 7. Bottleneck spatial marker from SIM.economyView / ECONOMY_BAR
    let bottleneck = null;
    const ev = typeof SIM !== 'undefined' && typeof SIM.economyView === 'function' ? (() => { try { return SIM.economyView(S0, g); } catch (e) { return null; } })() : null;
    const rawBn = ev && ev.bottleneck;
    const bnKey = rawBn && typeof rawBn === 'object' ? (rawBn.k || null) : (typeof ECONOMY_BAR !== 'undefined' && ECONOMY_BAR.view ? ECONOMY_BAR.view()?.bottleneckKey : null);
    const bnText = rawBn && typeof rawBn === 'object'
      ? (rawBn.text || rawBn.why || '')
      : (typeof ECONOMY_BAR !== 'undefined' && ECONOMY_BAR.view ? ECONOMY_BAR.view()?.bottleneck || '' : '');
    if (bnKey && bnText) {
      let anchor = home;
      if (bnKey === 'wood') anchor = woodPt || home;
      else if (bnKey === 'food') anchor = granary || fields[0] || home;
      else if (bnKey === 'cloth') anchor = loom || (g.pasture && Number.isFinite(g.pasture.x) ? g.pasture : null) || home;
      else if (bnKey === 'tools') anchor = workshop || stonePt || home;
      else if (bnKey === 'salt') anchor = smokehouse || saltern || fishSrc || home;
      bottleneck = { k: bnKey, x: anchor.x, y: anchor.y, text: bnText };
    }

    return { flows: flows.slice(0, 7), shops: buildFallbackShops(S0, g), bottleneck };
  }

  function readView(S0, g) {
    if (!S0 || !g || !g.home) return { flows: [], shops: [], bottleneck: null };
    const k = `${S0.seed}:${S0.tick}:${g.id}:${(g.builds || []).length}:${(g.fields || []).length}:${g.site ? g.site.kind : ''}`;
    if (cacheKey === k && cachedView) return cachedView;
    cacheKey = k;
    if (typeof SIM !== 'undefined' && typeof SIM.logisticsView === 'function') {
      try {
        const raw = SIM.logisticsView(S0, g);
        if (raw && typeof raw === 'object' && Array.isArray(raw.flows)) {
          cachedView = {
            flows: raw.flows.filter(f => f && f.from && f.to),
            shops: Array.isArray(raw.shops) ? raw.shops : buildFallbackShops(S0, g),
            bottleneck: raw.bottleneck && Number.isFinite(raw.bottleneck.x) && Number.isFinite(raw.bottleneck.y) ? raw.bottleneck : null
          };
          return cachedView;
        }
      } catch (e) {}
    }
    cachedView = buildFallbackView(S0, g);
    return cachedView;
  }

  function ensureDom() {
    if (wrap && wrap.isConnected) return true;
    if (typeof plate === 'undefined' || !plate) return false;
    wrap = document.createElement('div');
    wrap.id = 'logisticsOverlay';
    wrap.className = 'logi-wrap';
    wrap.hidden = true;
    const defs = Object.entries(KIND_STYLE).map(([k, st]) =>
      `<marker id="logiArr_${k}" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M1.5 1.5L8.5 5L1.5 8.5z" fill="${st.color}"/></marker>`
    ).join('');
    wrap.innerHTML = `<svg class="logi-svg" id="logisticsSvg" aria-hidden="true"><defs>${defs}</defs><g id="logisticsPaths"></g></svg><div class="logi-labs" id="logisticsLabels"></div>`;
    plate.appendChild(wrap);
    svg = wrap.querySelector('#logisticsPaths');
    labs = wrap.querySelector('#logisticsLabels');
    return true;
  }

  function projectPt(x, y, lift, pw, ph, tmpV) {
    if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
      const h = (typeof gh === 'function' ? Math.max(0, gh(x, y)) : 0) + lift;
      tmpV.set(x, h, y).project(V3.cam);
      if (tmpV.z > 1) return null;
      return { sx: (tmpV.x + 1) * 0.5 * pw, sy: (1 - tmpV.y) * 0.5 * ph };
    }
    if (typeof cv !== 'undefined' && cv && typeof T !== 'undefined') {
      const r = cv.getBoundingClientRect();
      const k = cv.width / Math.max(1, r.width);
      return { sx: (x * T.k + T.ox) / k, sy: (y * T.k + T.oy) / k - lift * 0.35 };
    }
    return null;
  }

  function shortBnLabel(bn) {
    const names = { food: 'Еда', wood: 'Лес', cloth: 'Тепло', tools: 'Орудия', salt: 'Соль' };
    const head = names[bn.k] ? `${names[bn.k]}: ` : '';
    const txt = String(bn.text || '').replace(/\.$/, '');
    const cut = txt.length > 34 ? `${txt.slice(0, 33)}…` : txt;
    return `${head}${cut}`;
  }

  function renderFrame(now) {
    if (!enabled) {
      rafOn = false;
      if (wrap) wrap.hidden = true;
      return;
    }
    requestAnimationFrame(renderFrame);
    if (now - lastFrameAt < 34) return; // ~30 fps cap, crisp and light
    lastFrameAt = now;

    if (!isCampaignUi() || !ensureDom()) {
      if (wrap) wrap.hidden = true;
      return;
    }
    const a = typeof heroA === 'function' ? heroA() : null;
    const g = a && a.group != null && S._g ? S._g.get(a.group) : null;
    if (!g || !g.home) {
      wrap.hidden = true;
      return;
    }

    const pw = plate.clientWidth, ph = plate.clientHeight;
    if (pw < 100 || ph < 100) { wrap.hidden = true; return; }
    wrap.hidden = false;

    const lv = readView(S, g);
    const tmpV = typeof THREE !== 'undefined' ? new THREE.Vector3() : { x: 0, y: 0, z: 0 };
    const pathParts = [];
    const labParts = [];
    const placed = typeof PIN_LAYOUT !== 'undefined' && PIN_LAYOUT.hudRects ? PIN_LAYOUT.hudRects(6).slice() : [];
    const pr = plate.getBoundingClientRect();
    const econ = $('campEconomy');
    if (econ && !econ.hidden) {
      const er = econ.getBoundingClientRect();
      if (er.width > 1 && er.height > 1) placed.push({ x1: er.left - pr.left - 6, y1: er.top - pr.top - 6, x2: er.right - pr.left + 6, y2: er.bottom - pr.top + 6 });
    }
    // Q6: include 3D building memory labels (.l3bmem — «★ Ваша коптильня / Ваш амбар») & village plaques so bottleneck pills never overlap them
    for (const pin of plate.querySelectorAll('.raise-say:not([hidden]), .scene-pin, .chance-pin, .oath-pin, #dayScenePins:not([hidden])>*, .vm-box:not([hidden])>.vm-tag:not([hidden]), #v3lab:not([hidden])>.l3bmem, #v3lab:not([hidden])>.l3, #v3lab:not([hidden])>.l3landing, #v3lab:not([hidden])>.l3person, #v3lab:not([hidden])>.l3old')) {
      if (pin.hidden || pin.style.visibility === 'hidden' || pin.style.opacity === '0') continue;
      const r = pin.getBoundingClientRect();
      const padPin = pin.classList && pin.classList.contains('l3bmem') ? 8 : 4;
      if (r.width > 1 && r.height > 1) placed.push({ x1: r.left - pr.left - padPin, y1: r.top - pr.top - padPin, x2: r.right - pr.left + padPin, y2: r.bottom - pr.top + padPin });
    }
    const hits = (x1, y1, x2, y2, pad = 4) => placed.some(p => x1 - pad < p.x2 && x2 + pad > p.x1 && y1 - pad < p.y2 && y2 + pad > p.y1);

    // 1. Soft curved arcs for active village flows
    for (const f of lv.flows) {
      const st = KIND_STYLE[f.kind] || KIND_STYLE.wood;
      const dist = Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y);
      const peakLift = Math.min(18, 4.5 + dist * 0.055);
      const pts = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wx = f.from.x + (f.to.x - f.from.x) * t;
        const wy = f.from.y + (f.to.y - f.from.y) * t;
        const lift = 2.6 + Math.sin(t * Math.PI) * peakLift;
        const sp = projectPt(wx, wy, lift, pw, ph, tmpV);
        if (sp) pts.push(sp);
      }
      if (pts.length < 3) continue;
      const visible = pts.some(p => p.sx >= -30 && p.sx <= pw + 30 && p.sy >= -30 && p.sy <= ph + 30);
      if (!visible) continue;

      let d = `M${pts[0].sx.toFixed(1)},${pts[0].sy.toFixed(1)}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].sx + pts[i + 1].sx) * 0.5;
        const my = (pts[i].sy + pts[i + 1].sy) * 0.5;
        d += ` Q${pts[i].sx.toFixed(1)},${pts[i].sy.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
      }
      const last = pts[pts.length - 1];
      d += ` L${last.sx.toFixed(1)},${last.sy.toFixed(1)}`;

      const sw = f.active ? Math.min(3.4, 2.0 + Math.min(4, f.workers || 0) * 0.3) : 1.7;
      pathParts.push(`<path class="logi-halo" d="${d}" stroke-width="${(sw + 2.4).toFixed(1)}"/>`);
      pathParts.push(`<path class="logi-path${f.active ? '' : ' is-idle'}" d="${d}" stroke="${st.color}" stroke-width="${sw.toFixed(1)}" marker-end="url(#logiArr_${KIND_STYLE[f.kind] ? f.kind : 'wood'})"/>`);
      pathParts.push(`<circle cx="${pts[0].sx.toFixed(1)}" cy="${pts[0].sy.toFixed(1)}" r="3.2" fill="${st.color}" stroke="rgba(250,244,229,.88)" stroke-width="1.3"/>`);

      // Midpoint label pill along the visible on-screen portion of the arc (de-conflicted against HUD & pins)
      const visPts = pts.filter(p => p.sx > 76 && p.sx < pw - 76 && p.sy > 72 && p.sy < ph - 72);
      const mid = visPts.length ? visPts[Math.floor(visPts.length / 2)] : pts[Math.floor(pts.length / 2)];
      if (mid && mid.sx > 48 && mid.sx < pw - 48 && mid.sy > 68 && mid.sy < ph - 66) {
        const lbl = f.note || (f.from.label && f.to.label ? `${f.from.label} → ${f.to.label}` : st.name);
        const wTxt = f.workers > 0 ? ` · ${f.workers}` : '';
        const bw = Math.max(58, (lbl.length + wTxt.length) * 6.3 + 22);
        const bh = 21;
        const lx = Math.max(bw * 0.5 + 12, Math.min(pw - bw * 0.5 - 12, mid.sx));
        const ly = mid.sy;
        const x1 = lx - bw * 0.5, y1 = ly - bh * 0.5, x2 = lx + bw * 0.5, y2 = ly + bh * 0.5;
        if (!hits(x1, y1, x2, y2, 4)) {
          placed.push({ x1, y1, x2, y2 });
          const tip = [lbl, f.workers > 0 ? `занято: ${f.workers}` : '', f.active ? 'поток идёт' : 'сейчас тихо'].filter(Boolean).join(' · ');
          labParts.push(`<span class="logi-pill" style="--lc:${st.color};left:${lx.toFixed(0)}px;top:${ly.toFixed(0)}px" title="${esc(tip)}"><i></i>${esc(lbl)}${f.workers > 0 ? ` <em>· ${f.workers}</em>` : ''}</span>`);
        }
      }
    }

    // 2. Soft spatial bottleneck marker (nudge cleanly around HUD, active pins & building labels like «★ Ваша коптильня / Ваш амбар»)
    lastBn = lv.bottleneck || null;
    if (lastBn) {
      const bp = projectPt(lastBn.x, lastBn.y, 6, pw, ph, tmpV);
      if (bp && bp.sx > 24 && bp.sx < pw - 24 && bp.sy > 54 && bp.sy < ph - 44) {
        const pulseR = (typeof reduce !== 'undefined' && reduce) ? 14 : 13 + Math.sin(now * 0.0045) * 3;
        pathParts.push(`<circle class="logi-bn-ring" cx="${bp.sx.toFixed(1)}" cy="${bp.sy.toFixed(1)}" r="${pulseR.toFixed(1)}"/>`);
        const lbl = shortBnLabel(lastBn);
        const bw = Math.max(106, lbl.length * 6.9 + 34);
        const bh = 26;
        const sideDx = Math.round(bw * 0.56 + 18);
        const bnOffsets = [
          [0, -22], [0, 44], [0, -54],
          [sideDx, -12], [-sideDx, -12],
          [sideDx, 36], [-sideDx, 36],
          [0, -84], [0, 76],
          [sideDx + 10, -48], [-(sideDx + 10), -48],
          [0, -114], [0, 108]
        ];
        let bnAt = null;
        for (const [ox, oy] of bnOffsets) {
          const lx = Math.max(bw * 0.5 + 10, Math.min(pw - bw * 0.5 - 10, bp.sx + ox));
          const ly = Math.max(bh + 66, Math.min(ph - 62, bp.sy + oy));
          const box = { x1: lx - bw * 0.5, y1: ly - bh, x2: lx + bw * 0.5, y2: ly };
          if (!hits(box.x1, box.y1, box.x2, box.y2, 6)) {
            bnAt = { lx, ly, box };
            break;
          }
        }
        if (bnAt) {
          placed.push(bnAt.box);
          const pyMid = bnAt.ly - bh * 0.5;
          if (Math.hypot(bnAt.lx - bp.sx, pyMid - bp.sy) > 26) {
            pathParts.push(`<line class="logi-bn-lead" x1="${bp.sx.toFixed(1)}" y1="${bp.sy.toFixed(1)}" x2="${bnAt.lx.toFixed(1)}" y2="${pyMid.toFixed(1)}"/>`);
          }
          labParts.push(`<button type="button" class="logi-bn-pin" data-logi-bn style="left:${bnAt.lx.toFixed(0)}px;top:${bnAt.ly.toFixed(0)}px" title="${esc(lastBn.text)}"><span>▲ ${esc(lbl)}</span></button>`);
        }
      }
    }

    svg.innerHTML = pathParts.join('');
    labs.innerHTML = labParts.join('');
  }

  function setEnabled(next) {
    const v = !!next;
    if (enabled === v) return enabled;
    enabled = v;
    if (typeof ECONOMY_BAR !== 'undefined' && ECONOMY_BAR.update) ECONOMY_BAR.update(true);
    if (enabled) {
      cacheKey = '';
      lastFrameAt = 0;
      if (!rafOn) {
        rafOn = true;
        requestAnimationFrame(renderFrame);
      }
    } else if (wrap) {
      wrap.hidden = true;
      if (svg) svg.innerHTML = '';
      if (labs) labs.innerHTML = '';
    }
    return enabled;
  }

  function toggle() { return setEnabled(!enabled); }

  document.addEventListener('click', ev => {
    const btn = ev.target && ev.target.closest && ev.target.closest('[data-flows-toggle]');
    if (btn) {
      ev.stopPropagation();
      toggle();
      return;
    }
    const bn = ev.target && ev.target.closest && ev.target.closest('[data-logi-bn]');
    if (bn && lastBn) {
      ev.stopPropagation();
      if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
      if (typeof V3 !== 'undefined' && V3.on && typeof fly3D === 'function') {
        fly3D(lastBn.x, lastBn.y, false, 140);
      } else if (typeof vt !== 'undefined') {
        vt = { x: lastBn.x, y: lastBn.y, z: Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.2) };
      }
    }
  });

  window.__labLogistics = {
    on: () => setEnabled(true),
    off: () => setEnabled(false),
    toggle,
    isOn: () => enabled,
    view: () => {
      const a = typeof heroA === 'function' ? heroA() : null;
      const g = a && a.group != null && S && S._g ? S._g.get(a.group) : null;
      return g ? readView(S, g) : null;
    }
  };

  return { isOn: () => enabled, setEnabled, toggle, readView };
})();
