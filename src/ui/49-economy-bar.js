/* ---------- Полоса 5 ресурсов хозяйства деревни (Фаза А · ISLEBORN) ---------- */
// Pure read-only UI strip inside #campTop showing the 5 core village economy loops:
//   1. Еда (зерно и припас на месяцы)
//   2. Лес (брёвна и дрова)
//   3. Тепло / ткань (шерсть и одежда к зиме)
//   4. Орудия (мастерская, кузня, износ)
//   5. Заготовки / соль (сохранность рыбы и мяса)
// Reads SIM.economyView(S, g) when available (Codex PR #340), or falls back to a strict read-only adapter over g.
// Never mutates S or S.rng; zero jargon or percentages (Rule 8, AGENTS.md).

const ECONOMY_BAR = (() => {
  let lastKey = '';
  let openKey = null; // null | 'food' | 'wood' | 'cloth' | 'tools' | 'salt' | 'all'
  let lastView = null;

  const STATUS_LABEL = {
    ok: 'В достатке',
    tight: 'Впритык',
    short: 'Нехватка'
  };

  function normState(raw) {
    const s = String(raw || '').toLowerCase();
    if (s === 'short' || s === 'low' || s === 'bad' || s === 'scarce' || s === 'danger' || s === 'deficit' || s === 'crisis') return 'short';
    if (s === 'tight' || s === 'warn' || s === 'thin' || s === 'mid' || s === 'strain') return 'tight';
    return 'ok';
  }

  function fmtCount(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '0';
    if (n > 0 && n < 1) return '<1';
    return String(Math.round(n));
  }

  function fmtMonths(m) {
    const n = Number(m);
    if (!Number.isFinite(n) || n <= 0) return '0 мес';
    if (n < 1) return '<1 мес';
    if (n < 10) return `${String(Math.round(n * 10) / 10).replace('.', ',')} мес`;
    return `${Math.round(n)} мес`;
  }

  function hasBuild(g, kind) {
    const bs = g && g.builds;
    if (!Array.isArray(bs)) return false;
    return bs.some(b => b && b.kind === kind && b.state !== 'ruin' && b.state !== 'burned');
  }

  function buildFallbackView(S0, g) {
    const n = Math.max(1, (g.members || []).length);
    const season = typeof SIM !== 'undefined' && typeof SIM.seasonOf === 'function'
      ? SIM.seasonOf(S0.tick, S0.climate)
      : Math.floor(((S0.tick || 0) % 360) / 90);
    const coldSoon = season === 3 || season === 0;

    const hasGranary = hasBuild(g, 'granary');
    const hasDrybarn = hasBuild(g, 'drybarn');
    const hasLoom = hasBuild(g, 'loom');
    const hasWorkshop = hasBuild(g, 'workshop');
    const hasSmithy = hasBuild(g, 'smithy');
    const hasSmoke = hasBuild(g, 'smokehouse');
    const hasSalt = hasBuild(g, 'saltern');

    // 1. Food (months of supply for village)
    const treas = Math.max(0, g.treasury || 0);
    const months = treas / n;
    const foodSt = (months < 2.5 || (g.hungryM || 0) > 0) ? 'short' : months < 5.0 ? 'tight' : 'ok';
    const foodWhy = foodSt === 'short'
      ? 'Общего припаса до новой жатвы в обрез — деревне грозит голод.'
      : !hasGranary
        ? 'Зерно хранится в ямах и сыреет — нужен амбар.'
        : !hasDrybarn && (g.fields || []).length >= 2
          ? 'Снопы сохнут под открытым небом — с овином урожай сохранится лучше.'
          : `Общий запас: ${typeof measW === 'function' ? measW(treas) : `${Math.round(treas)} мер`} на ${n} чел. (${fmtMonths(months)}).`;

    // 2. Wood (logs & firewood)
    const wood = Math.max(0, g.wood || 0);
    const woodNeed = Math.max(8, n * (season === 0 ? 1.5 : 1.1));
    const woodSt = wood < Math.max(4, n * 0.45) ? 'short' : wood < woodNeed ? 'tight' : 'ok';
    const woodWhy = woodSt === 'short'
      ? (g.woodCell == null ? 'Ближний лес сведён — дрова и брёвна приходится возить издалека.' : 'Брёвен и дров не хватает на стройку и топки.')
      : woodSt === 'tight'
        ? 'Леса хватает на очаги, но на крупную стройку придётся нарубить ещё.'
        : `В запасе ${fmtCount(wood)} возов брёвен и дров — хватит на очаги и починку.`;

    // 3. Cloth & warmth
    const cloth = Math.max(0, g.cloth || 0);
    const wool = Math.max(0, g.wool || 0);
    const flock = (g.goats || 0) + (g.sheep || 0);
    const clothNeed = Math.max(2, n * (coldSoon ? 0.55 : 0.4));
    const clothSt = cloth < Math.max(1, n * 0.2) ? 'short' : cloth < clothNeed ? 'tight' : 'ok';
    const clothWhy = clothSt !== 'ok'
      ? (!hasLoom && wool >= 1
          ? 'Шерсть лежит в мешках без дела — нужна ткацкая изба.'
          : flock < 3
            ? 'Мало скота на шерсть — к зиме дворам не хватит тёплой одежды.'
            : 'К зиме не хватает тёплой ткани — нужна ткацкая изба и пряжа.')
      : `Полотна в запасе: ${fmtCount(cloth)}${wool >= 1 ? `, и шерсти ещё на ${fmtCount(wool * 2)}` : ''}. Дворы одеты к холодам.`;

    // 4. Tools & craft
    const tools = Math.max(0, g.tools || 0);
    const iron = Math.max(0, g.ironTools || 0);
    const toolsNeed = Math.max(3, n * 0.7);
    const toolsSt = tools < Math.max(2, n * 0.35) ? 'short' : tools < toolsNeed ? 'tight' : 'ok';
    const toolsWhy = toolsSt !== 'ok'
      ? (!hasWorkshop
          ? 'Нет мастерской — чинить и ладить орудия почти некому.'
          : 'Орудий не хватает на всех работников — труд в поле и лесу идёт медленнее.')
      : (!hasSmithy && iron < 1
          ? `Орудий ${fmtCount(tools)}, но все каменные — с кузней работа пойдёт быстрее.`
          : `Орудий ${fmtCount(tools)}${iron >= 1 ? ` (из них железных: ${fmtCount(iron)})` : ''} — руки обеспечены.`);

    // 5. Preserves & salt (fish/meat longevity)
    const salt = Math.max(0, g.salt || 0);
    const fresh = Math.max(0, g.freshFood || 0);
    const cured = Math.max(0, g.curedFood || 0);
    const saltSt = (salt < 0.5 && !hasSmoke && cured < n * 0.3) ? 'short'
      : (salt < Math.max(1.5, n * 0.25) && !hasSmoke) ? 'tight'
      : 'ok';
    const saltVal = salt >= 0.5 ? fmtCount(salt) : (hasSmoke ? (cured >= 1 ? fmtCount(cured) : 'дым') : 'нет');
    const saltWhy = saltSt === 'short'
      ? (fresh > n * 0.5
          ? 'Свежая рыба и мясо быстро портятся — нужна коптильня или солеварня.'
          : 'Соли и коптильни нет — свежий улов и дичь не переживают дороги в зиму.')
      : saltSt === 'tight'
        ? 'Соли впритык — для долгого припаса пригодится солеварня или коптильня.'
        : hasSmoke && salt < 0.5
          ? `Коптильня бережёт улов и мясо в дыму${cured >= 1 ? ` (заготовок: ${fmtCount(cured)})` : ''}.`
          : `Соли в запасе: ${fmtCount(salt)}${hasSmoke ? ', работает и коптильня' : ''} — рыба и мясо хранятся долго.`;

    const items = [
      { key: 'food', name: 'Еда', icon: 'grain', val: fmtMonths(months), state: foodSt, why: foodWhy },
      { key: 'wood', name: 'Лес', icon: 'forest', val: fmtCount(wood), state: woodSt, why: woodWhy },
      { key: 'cloth', name: 'Тепло', icon: 'cloth', val: fmtCount(cloth), state: clothSt, why: clothWhy },
      { key: 'tools', name: 'Орудия', icon: 'anvil', val: fmtCount(tools), state: toolsSt, why: toolsWhy },
      { key: 'salt', name: 'Соль', icon: 'salt', val: saltVal, state: saltSt, why: saltWhy }
    ];

    // Pick the single clearest village bottleneck
    let bottleneck = '';
    if (foodSt === 'short') bottleneck = 'Главное узкое место: не хватает еды до новой жатвы.';
    else if (!hasGranary && months >= 2.5) bottleneck = 'Без амбара зерно сыреет в ямах и убывает.';
    else if (clothSt === 'short' && coldSoon) bottleneck = 'К зиме не хватает тёплой ткани — нужна ткацкая изба.';
    else if (woodSt === 'short') bottleneck = 'Деревне не хватает леса и дров на очаги и срубы.';
    else if (toolsSt === 'short') bottleneck = !hasWorkshop ? 'Нет мастерской — работникам не хватает орудий.' : 'Орудия износились быстрее, чем их чинят.';
    else if (saltSt === 'short') bottleneck = 'Без соли и коптильни рыба и мясо быстро портятся.';
    else if (clothSt === 'short') bottleneck = !hasLoom ? 'К холодам не хватает ткани — нужна ткацкая изба.' : 'Мало шерсти на тёплую одежду.';
    else if (!hasSmoke && !hasSalt && fresh > n * 0.4) bottleneck = 'Рыба и мясо портятся без соли и дыма.';

    return { items, bottleneck, calm: !bottleneck };
  }

  function adaptEngineView(ev, S0, g) {
    if (!ev || typeof ev !== 'object') return buildFallbackView(S0, g);
    const fb = buildFallbackView(S0, g);
    const mapOne = (key, fbItem) => {
      const src = ev[key];
      if (!src || typeof src !== 'object') return fbItem;
      const state = normState(src.status || src.state || src.level || src.tone || fbItem.state);
      let val = fbItem.val;
      if (src.short != null && src.short !== '') val = String(src.short);
      else if (key === 'food' && Number.isFinite(src.months)) val = fmtMonths(src.months);
      else if (key === 'salt' && Number.isFinite(src.stock)) val = src.stock >= 0.5 ? fmtCount(src.stock) : (Number.isFinite(src.smoked) && src.smoked >= 1 ? fmtCount(src.smoked) : 'нет');
      else if (Number.isFinite(src.stock)) val = key === 'food' ? fmtMonths(src.stock / Math.max(1, ev.adults || 1)) : fmtCount(src.stock);
      else if (Number.isFinite(src.value)) val = key === 'food' ? fmtMonths(src.value) : fmtCount(src.value);
      else if (Number.isFinite(src.amount)) val = key === 'food' ? fmtMonths(src.amount) : fmtCount(src.amount);
      else if (Number.isFinite(src.qty)) val = fmtCount(src.qty);
      const hint = typeof src.bottleneck === 'string' && src.bottleneck ? ` ${src.bottleneck}` : '';
      const why = (src.why || src.note || src.tip || src.text || fbItem.why) + hint;
      const name = src.label || src.name || fbItem.name;
      return { ...fbItem, name, val, state, why };
    };
    const items = fb.items.map(it => mapOne(it.key, it));
    const rawBn = ev.bottleneck;
    const bottleneck = typeof rawBn === 'string'
      ? rawBn
      : rawBn && typeof rawBn === 'object'
        ? [rawBn.text || rawBn.why || rawBn.label || rawBn.note, rawBn.buildHint].filter(Boolean).join(' ')
        : '';
    return { items, bottleneck, calm: !bottleneck };
  }

  function readView(S0, g) {
    if (typeof SIM !== 'undefined' && typeof SIM.economyView === 'function') {
      try {
        return adaptEngineView(SIM.economyView(S0, g), S0, g);
      } catch (e) {
        return buildFallbackView(S0, g);
      }
    }
    return buildFallbackView(S0, g);
  }

  function iconSvg(name) {
    if (typeof uiIcon === 'function') return uiIcon(name, 'ec-ico');
    return '';
  }

  function worstItem(items) {
    return items.find(x => x.state === 'short') || items.find(x => x.state === 'tight') || items[0];
  }

  function renderPopover(view) {
    if (!openKey || !view) return '<div class="ec-pop" id="campEconPop" hidden></div>';
    if (openKey === 'all') {
      const rows = view.items.map(it => `<div class="ec-pop-row is-${it.state}">
        <span>${iconSvg(it.icon)}${esc(it.name)}</span>
        <b>${esc(it.val)} · ${esc(STATUS_LABEL[it.state] || '')}</b>
      </div>`).join('');
      const bn = view.bottleneck
        ? `<p class="ec-pop-bn">${esc(view.bottleneck)}</p>`
        : '<p class="ec-pop-bn is-calm">Хозяйство деревни в равновесии: дворы обеспечены всем нужным.</p>';
      return `<div class="ec-pop" id="campEconPop" role="dialog" aria-label="Хозяйство деревни">
        <div class="ec-pop-hd"><strong>Хозяйство деревни</strong></div>
        <div class="ec-pop-list">${rows}</div>
        ${bn}
      </div>`;
    }
    const it = view.items.find(x => x.key === openKey);
    if (!it) return '<div class="ec-pop" id="campEconPop" hidden></div>';
    const bn = view.bottleneck
      ? `<p class="ec-pop-bn">${esc(view.bottleneck)}</p>`
      : '<p class="ec-pop-bn is-calm">Хозяйство в равновесии: узких мест сейчас нет.</p>';
    return `<div class="ec-pop" id="campEconPop" role="dialog" aria-label="${esc(it.name)}">
      <div class="ec-pop-hd">
        <strong>${esc(it.name)}: ${esc(it.val)}</strong>
        <span class="ec-pop-st is-${it.state}">${esc(STATUS_LABEL[it.state] || '')}</span>
      </div>
      <p class="ec-pop-desc">${esc(it.why)}</p>
      ${bn}
    </div>`;
  }

  function update(force) {
    const el = $('campEconomy');
    if (!el || !S) return;
    const isCamp = typeof heroOn === 'function' && heroOn()
      && !document.body.classList.contains('full-ui')
      && !document.body.classList.contains('title-screen')
      && !document.body.classList.contains('camp-setup')
      && !document.body.classList.contains('exp')
      && !document.body.classList.contains('atl');
    const a = isCamp && typeof heroA === 'function' ? heroA() : null;
    const g = a && a.group != null && S._g ? S._g.get(a.group) : null;
    const show = !!(isCamp && g && g.home);

    el.hidden = !show;
    if (!show) {
      openKey = null;
      lastKey = '';
      lastView = null;
      return;
    }

    const view = readView(S, g);
    lastView = view;
    const sig = [
      g.id, Math.floor((S.tick || 0) / 1),
      view.items.map(x => `${x.key}:${x.val}:${x.state}`).join(','),
      view.bottleneck, openKey || ''
    ].join('|');
    if (!force && sig === lastKey) return;
    lastKey = sig;

    const chips = view.items.map(it => {
      const active = openKey === it.key;
      const tip = `${it.name}: ${it.val} (${STATUS_LABEL[it.state]}). ${it.why}`;
      return `<button type="button" class="ec-chip is-${it.state}${active ? ' is-open' : ''}" data-econ-k="${it.key}" aria-expanded="${active}" title="${esc(tip)}">
        ${iconSvg(it.icon)}<span class="ec-lbl">${esc(it.name)}</span><span class="ec-val">${esc(it.val)}</span>
      </button>`;
    }).join('');

    const w = worstItem(view.items);
    const mobTxt = w.state === 'short'
      ? `${w.name}: нехватка`
      : w.state === 'tight'
        ? `${w.name}: впритык`
        : `Хозяйство · ${view.items[0].val}`;
    const mobBtn = `<button type="button" class="ec-mob-btn is-${w.state}" data-econ-k="all" aria-expanded="${openKey === 'all'}" title="Показать все 5 ресурсов хозяйства деревни">
      ${iconSvg(w.icon)}<span>${esc(mobTxt)}</span>
    </button>`;

    el.innerHTML = `<div class="ec-strip" role="group" aria-label="Пять ресурсов деревни">${chips}</div>${mobBtn}${renderPopover(view)}`;
  }

  function close() {
    if (!openKey) return;
    openKey = null;
    update(true);
  }

  document.addEventListener('click', ev => {
    const btn = ev.target.closest && ev.target.closest('[data-econ-k]');
    if (btn) {
      ev.stopPropagation();
      const k = btn.dataset.econK;
      openKey = openKey === k ? null : k;
      update(true);
      return;
    }
    if (openKey && (!ev.target.closest || !ev.target.closest('#campEconomy'))) {
      close();
    }
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && openKey) close();
  });

  return { update, close, view: () => lastView };
})();
