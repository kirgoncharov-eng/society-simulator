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

  function isHeroChief(S0, g) {
    if (!S0 || !g || typeof heroA !== 'function') return false;
    const a = heroA();
    return !!(a && g.leader === a.id);
  }

  // Rewrite chief-style imperative hints into resident-appropriate phrasing when the hero is not the chief.
  function adaptHintTone(text, key, isChief) {
    const s = String(text || '').trim();
    if (!s || isChief) return s;
    const exact = {
      'Отправьте людей за рыбой и на охоту.': 'Можно порыбачить, пойти на промысел или поднять вопрос на сходе.',
      'Сложите хлеб в амбар.': 'Можно вынести постройку амбара на сход.',
      'Заготовьте хворост для очагов.': 'Можно нарубить дров или заготовить хворост для очагов.',
      'Пошлите лесорубов за брёвнами.': 'Можно нарубить брёвен или вынести стройку на сход.',
      'Поставьте ткацкую избу.': 'Можно открыть свою ткацкую или вынести стройку на сход.',
      'Выменяйте шерсть или заведите овец.': 'Пригодится шерсть с торга или свой скот на дворе.',
      'Постройте мастерскую.': 'Можно вынести постройку мастерской на сход.',
      'Принесите камень в мастерскую.': 'В мастерской ждут камень — можно подсобить с добычей.',
      'Поручите мастеру сделать орудия.': 'Стоит подсобить в мастерской или выменять орудия.',
      'Коптите улов на дровах.': 'Улов можно закоптить в коптильне без соли.',
      'Выменяйте соль или поставьте коптильню.': 'Можно открыть свою коптильню или выменять соль.'
    };
    if (exact[s]) return exact[s];
    if (/^(Пошлите|Отправьте|Поручите|Велите)\b/i.test(s)) {
      if (key === 'wood') return 'Можно нарубить брёвен или вынести стройку на сход.';
      if (key === 'food') return 'Можно порыбачить, пойти на промысел или поднять вопрос на сходе.';
      if (key === 'tools') return 'Стоит подсобить в мастерской или вынести стройку на сход.';
      return 'Можно подсобить своим трудом или вынести вопрос на сход.';
    }
    if (/^(Постройте|Поставьте)\b/i.test(s)) {
      if (key === 'cloth') return 'Можно открыть свою ткацкую или вынести стройку на сход.';
      if (key === 'salt') return 'Можно открыть свою коптильню или вынести стройку на сход.';
      return 'Можно вынести стройку на сход или взяться за своё дело.';
    }
    return s;
  }

  function joinDesc(a, b) {
    const t1 = String(a || '').trim();
    const t2 = String(b || '').trim();
    if (!t1) return t2;
    if (!t2 || t1.includes(t2)) return t1;
    return `${t1} ${t2}`;
  }

  function buildFallbackView(S0, g) {
    const n = Math.max(1, (g.members || []).length);
    const isChief = isHeroChief(S0, g);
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

    // 2. Wood (logs & firewood separately)
    const logs = Math.max(0, g.wood || 0);
    const fuel = Math.max(0, g.fuel || 0);
    const wood = logs + fuel;
    const woodNeed = Math.max(8, n * (season === 0 ? 1.5 : 1.1));
    const woodSt = logs < Math.max(3, n * 0.35) ? 'short' : wood < woodNeed ? 'tight' : 'ok';
    const woodHint = adaptHintTone(fuel < n * 0.8 ? 'Заготовьте хворост для очагов.' : 'Пошлите лесорубов за брёвнами.', 'wood', isChief);
    const woodWhy = woodSt === 'short'
      ? joinDesc(g.woodCell == null ? 'Ближний лес сведён — дрова и брёвна приходится возить издалека.' : 'Брёвен и дров не хватает на стройку и топки.', woodHint)
      : woodSt === 'tight'
        ? 'Леса хватает на очаги, но на крупную стройку придётся нарубить ещё.'
        : `В запасе ${fmtCount(logs)} брёвен и ${fmtCount(fuel)} дров — хватит на очаги и починку.`;

    // 3. Cloth & warmth
    const cloth = Math.max(0, g.cloth || 0);
    const wool = Math.max(0, g.wool || 0);
    const flock = (g.goats || 0) + (g.sheep || 0);
    const clothNeed = Math.max(2, n * (coldSoon ? 0.55 : 0.4));
    const clothSt = cloth < Math.max(1, n * 0.2) ? 'short' : cloth < clothNeed ? 'tight' : 'ok';
    const clothWhy = clothSt !== 'ok'
      ? (!hasLoom && wool >= 1
          ? joinDesc('Шерсть лежит в мешках без дела — нужна ткацкая изба.', adaptHintTone('Поставьте ткацкую избу.', 'cloth', isChief))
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
          ? joinDesc('Нет мастерской — чинить и ладить орудия почти некому.', adaptHintTone('Постройте мастерскую.', 'tools', isChief))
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
      { key: 'wood', name: 'Лес', icon: 'forest', val: fmtCount(wood), state: woodSt, why: woodWhy, logs, fuel },
      { key: 'cloth', name: 'Тепло', icon: 'cloth', val: fmtCount(cloth), state: clothSt, why: clothWhy },
      { key: 'tools', name: 'Орудия', icon: 'anvil', val: fmtCount(tools), state: toolsSt, why: toolsWhy },
      { key: 'salt', name: 'Соль', icon: 'salt', val: saltVal, state: saltSt, why: saltWhy }
    ];

    // Pick the single clearest village bottleneck
    let bottleneck = '';
    let bottleneckKey = null;
    if (foodSt === 'short') { bottleneck = 'Не хватает еды до новой жатвы.'; bottleneckKey = 'food'; }
    else if (!hasGranary && months >= 2.5) { bottleneck = 'Без амбара зерно сыреет в ямах и убывает.'; bottleneckKey = 'food'; }
    else if (clothSt === 'short' && coldSoon) { bottleneck = 'К зиме не хватает тёплой ткани — нужна ткацкая изба.'; bottleneckKey = 'cloth'; }
    else if (woodSt === 'short') { bottleneck = 'Деревне не хватает леса и дров на очаги и срубы.'; bottleneckKey = 'wood'; }
    else if (toolsSt === 'short') { bottleneck = !hasWorkshop ? 'Нет мастерской — работникам не хватает орудий.' : 'Орудия износились быстрее, чем их чинят.'; bottleneckKey = 'tools'; }
    else if (saltSt === 'short') { bottleneck = 'Без соли и коптильни рыба и мясо быстро портятся.'; bottleneckKey = 'salt'; }
    else if (clothSt === 'short') { bottleneck = !hasLoom ? 'К холодам не хватает ткани — нужна ткацкая изба.' : 'Мало шерсти на тёплую одежду.'; bottleneckKey = 'cloth'; }
    else if (!hasSmoke && !hasSalt && fresh > n * 0.4) { bottleneck = 'Рыба и мясо портятся без соли и дыма.'; bottleneckKey = 'salt'; }

    return { items, bottleneck, bottleneckKey, calm: !bottleneck };
  }

  function adaptEngineView(ev, S0, g) {
    if (!ev || typeof ev !== 'object') return buildFallbackView(S0, g);
    const fb = buildFallbackView(S0, g);
    const isChief = isHeroChief(S0, g);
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
      const rawHint = typeof src.bottleneck === 'string' && src.bottleneck ? adaptHintTone(src.bottleneck, key, isChief) : '';
      const baseWhy = src.why || src.note || src.tip || src.text || fbItem.why;
      const why = joinDesc(baseWhy, rawHint);
      const name = src.label || src.name || fbItem.name;
      const extra = {};
      if (key === 'wood') {
        extra.logs = Number.isFinite(src.logs) ? Math.max(0, src.logs) : Math.max(0, g.wood || 0);
        extra.fuel = Number.isFinite(src.fuel) ? Math.max(0, src.fuel) : Math.max(0, g.fuel || 0);
      }
      return { ...fbItem, ...extra, name, val, state, why };
    };
    const items = fb.items.map(it => mapOne(it.key, it));
    const rawBn = ev.bottleneck;
    const bottleneckKey = rawBn && typeof rawBn === 'object' ? (rawBn.k || rawBn.key || null) : null;
    const bottleneck = typeof rawBn === 'string'
      ? adaptHintTone(rawBn, bottleneckKey, isChief)
      : rawBn && typeof rawBn === 'object'
        ? joinDesc(rawBn.text || rawBn.why || rawBn.label || rawBn.note, adaptHintTone(rawBn.buildHint, bottleneckKey, isChief))
        : '';
    return { items, bottleneck, bottleneckKey, calm: !bottleneck };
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
      const woodIt = view.items.find(x => x.key === 'wood');
      const woodSplit = woodIt && Number.isFinite(woodIt.logs) && Number.isFinite(woodIt.fuel)
        ? `<p class="ec-pop-split"><span>Брёвна: <b>${esc(fmtCount(woodIt.logs))}</b></span><span>Дрова: <b>${esc(fmtCount(woodIt.fuel))}</b></span></p>`
        : '';
      const bn = view.bottleneck
        ? `<p class="ec-pop-bn">${esc(view.bottleneck)}</p>`
        : '<p class="ec-pop-bn is-calm">Хозяйство деревни в равновесии: дворы обеспечены всем нужным.</p>';
      return `<div class="ec-pop" id="campEconPop" role="dialog" aria-label="Хозяйство деревни">
        <div class="ec-pop-hd"><strong>Хозяйство деревни</strong></div>
        <div class="ec-pop-list">${rows}</div>
        ${woodSplit}
        ${bn}
      </div>`;
    }
    const it = view.items.find(x => x.key === openKey);
    if (!it) return '<div class="ec-pop" id="campEconPop" hidden></div>';
    const woodSplit = it.key === 'wood' && Number.isFinite(it.logs) && Number.isFinite(it.fuel)
      ? `<p class="ec-pop-split"><span>Брёвна: <b>${esc(fmtCount(it.logs))}</b></span><span>Дрова: <b>${esc(fmtCount(it.fuel))}</b></span></p>`
      : '';
    const sameBn = !!(view.bottleneckKey && view.bottleneckKey === it.key)
      || !!(view.bottleneck && it.why && it.why.trim().includes(view.bottleneck.trim()));
    const bn = sameBn
      ? '<p class="ec-pop-bn is-focus">Главное узкое место деревни сейчас.</p>'
      : view.bottleneck
        ? `<p class="ec-pop-bn"><b>Главное узкое место:</b> ${esc(view.bottleneck)}</p>`
        : '<p class="ec-pop-bn is-calm">Хозяйство в равновесии: узких мест сейчас нет.</p>';
    return `<div class="ec-pop" id="campEconPop" role="dialog" aria-label="${esc(it.name)}">
      <div class="ec-pop-hd">
        <strong>${esc(it.name)}: ${esc(it.val)}</strong>
        <span class="ec-pop-st is-${it.state}">${esc(STATUS_LABEL[it.state] || '')}</span>
      </div>
      ${woodSplit}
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
    const flowsOn = typeof LOGISTICS_LAYER !== 'undefined' && LOGISTICS_LAYER.isOn ? !!LOGISTICS_LAYER.isOn() : false;
    const sig = [
      g.id, Math.floor((S.tick || 0) / 1),
      a.id, g.leader === a.id ? 1 : 0,
      view.items.map(x => `${x.key}:${x.val}:${x.state}:${x.logs ?? ''}:${x.fuel ?? ''}`).join(','),
      view.bottleneck, view.bottleneckKey || '', openKey || '', flowsOn ? 1 : 0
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

    const flowsBtn = `<button type="button" class="ec-flows-btn${flowsOn ? ' on' : ''}" id="campFlowsBtn" data-flows-toggle aria-pressed="${flowsOn}" title="Показать потоки хозяйства деревни на карте">
      <svg class="ec-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 11.5C5 11.5 5.5 4.5 9.5 4.5H13M10.8 2.5L13.2 4.5L10.8 6.5M2.5 5C4.6 5 5.5 11 9.5 11H13M10.8 9L13.2 11L10.8 13"/></svg><span>Потоки</span>
    </button>`;

    el.innerHTML = `<div class="ec-strip" role="group" aria-label="Пять ресурсов деревни">${chips}</div>${mobBtn}${flowsBtn}${renderPopover(view)}`;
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
