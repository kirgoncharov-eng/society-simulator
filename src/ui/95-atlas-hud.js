/* ---------- И1: Atlas of Epochs HUD controller (scale pills, collapsible drawer, 4-season medallion, clean view) ---------- */
(() => {
  const TITLES = { hero: 'Герой', chron: 'Хроника', fates: 'Судьбы', soc: 'Общества', lore: 'Предания, вера и народы', river: 'Река истории', market: 'Рынок', ctl: 'Деревни и вводные' };
  const WIDE = new Set(['soc', 'lore', 'river', 'market']);
  let activePane = 'chron';

  const setDrawer = (pane, toggleSame) => {
    if (toggleSame && pane === activePane && !document.body.classList.contains('drawer-closed')) {
      document.body.classList.add('drawer-closed');
      return;
    }
    activePane = pane;
    document.body.classList.remove('drawer-closed');
    document.body.classList.toggle('drawer-wide', WIDE.has(pane));
    const title = $('drawerTitle');
    if (title) title.textContent = TITLES[pane] || '';
  };

  document.querySelectorAll('.ptabs [data-p]').forEach(btn => {
    btn.addEventListener('click', () => {
      setDrawer(btn.dataset.p, true);
      sizeCanvas();
    });
  });
  $('drawerClose')?.addEventListener('click', () => document.body.classList.add('drawer-closed'));

  // Scale switcher («Остров / Деревня / Двор») wired to existing zoomCamera + #camZoom
  const SCALE_ZOOM = { island: 0, village: 44, yard: 82 };
  const scaleBtns = [...document.querySelectorAll('.scale-seg [data-scale]')];
  const syncScaleBtns = () => {
    const z = +(zoom?.value || 0);
    const cur = z >= 66 ? 'yard' : z >= 22 ? 'village' : 'island';
    for (const b of scaleBtns) b.classList.toggle('on', b.dataset.scale === cur);
  };
  for (const b of scaleBtns) {
    b.addEventListener('click', () => {
      if (b.dataset.scale !== 'yard' || !showHeroDoor3D()) zoomCamera(SCALE_ZOOM[b.dataset.scale] ?? 0);
      syncScaleBtns();
    });
  }
  zoom?.addEventListener('input', syncScaleBtns);
  $('camIsland')?.addEventListener('click', syncScaleBtns);

  // Clean HUD toggle (key H)
  const toggleClean = () => document.body.classList.toggle('clean-hud');
  $('cleanBtn')?.addEventListener('click', toggleClean);
  $('exitClean')?.addEventListener('click', toggleClean);
  $('painterly3d')?.addEventListener('change', e => {
    if (typeof setPainterly3D === 'function') setPainterly3D(e.target.checked);
  });

  // Compact camera options menu («режиссёр», «стоп-кадры», «бабочка» moved into popover without removing)
  const camOptsBtn = $('camOptsBtn'), camOptsMenu = $('camOptsMenu');
  if (camOptsBtn && camOptsMenu) {
    const setCamOpts = open => {
      camOptsMenu.hidden = !open;
      camOptsBtn.setAttribute('aria-expanded', String(open));
    };
    camOptsBtn.addEventListener('click', e => { e.stopPropagation(); setCamOpts(camOptsMenu.hidden); });
    document.addEventListener('click', e => {
      if (!camOptsMenu.hidden && !e.target.closest('.cam-opts-wrap')) setCamOpts(false);
    });
  }

  // И2: 5 map lenses (Мир / Вода / Владения / Торговля / Связи) + legend + hotkeys 1–5
  const LENS_KEYS = ['world', 'water', 'realm', 'trade', 'bonds'];
  const LENS_LEGEND = {
    world: '',
    water: '<span><i class="ln" style="background:#59b3cf"></i>чистая вода и родники</span><span><i class="ln" style="background:#e2a34f"></i>далеко или грязная</span><span><i class="ln" style="background:#e56156"></i>жажда / пересохло</span><span><i class="ln" style="background:#deb366"></i>мост</span>',
    realm: '<span><i style="background:#deb366"></i>владения и столицы</span><span><i class="ln" style="background:#e56156"></i>спорная межа / вражда</span><span><i class="ln" style="background:#59b3cf"></i>союз</span>',
    trade: '<span><i class="ln" style="background:#deb366"></i>торговые пути</span><span><i class="ln" style="background:#7ac087"></i>караваны и мастерские</span><span><i style="background:#e3c25a"></i>монета</span>',
    bonds: '<span><i class="ln" style="background:#59b3cf"></i>союз / побратим</span><span><i class="ln" style="background:#deb366"></i>родство / долг</span><span><i class="ln" style="background:#7ac087"></i>друг</span><span><i class="ln" style="background:#e67ea3"></i>любовь</span><span><i class="ln" style="background:#e56156"></i>вражда</span>'
  };
  const lensBtns = [...document.querySelectorAll('#lensDock [data-lens]')];
  const lensLegend = $('lensLegend');
  const setLens = lens => {
    if (!LENS_KEYS.includes(lens)) return;
    mapLens = lens;
    ownKey = ''; // force immediate re-paint of organic territory borders for the active lens
    for (const b of lensBtns) {
      const on = b.dataset.lens === lens;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    }
    if (lensLegend) {
      const html = LENS_LEGEND[lens] || '';
      lensLegend.innerHTML = html;
      lensLegend.hidden = !html;
    }
    // Analytic lenses live on the 2D map: gently switch from 3D to 2D if needed
    if (lens !== 'world' && typeof V3 !== 'undefined' && V3.on) $('v2d')?.click();
  };
  for (const b of lensBtns) b.addEventListener('click', () => setLens(b.dataset.lens));

  window.addEventListener('keydown', e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); $('play')?.click(); }
    else if (e.code === 'KeyC' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (typeof heroOn === 'function' && heroOn() && typeof focusHeroYard === 'function') {
        e.preventDefault();
        focusHeroYard({ force: true });
      }
    }
    else if (e.code === 'KeyV' && !e.metaKey && !e.ctrlKey && !e.altKey) { if (typeof strollOpen === 'function') strollOpen(); }
    else if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey) toggleHeroView();
    else if (e.key >= '1' && e.key <= '5' && !e.metaKey && !e.ctrlKey && !e.altKey) setLens(LENS_KEYS[+e.key - 1]);
    else if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') toggleClean();
    else if ((e.key === 'p' || e.key === 'P' || e.key === 'з' || e.key === 'З') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (typeof setPainterly3D === 'function') setPainterly3D(!V3.painterly);
    }
    else if (e.key === 'Escape') {
      if (typeof villageOrbit !== 'undefined' && villageOrbit && typeof stopVillageOrbit === 'function') stopVillageOrbit();
      else if (document.body.classList.contains('clean-hud')) toggleClean();
      else if ($('camOptsMenu') && !$('camOptsMenu').hidden) { $('camOptsMenu').hidden = true; $('camOptsBtn')?.setAttribute('aria-expanded', 'false'); }
      else if ($('wayTip') && !$('wayTip').hidden) hideWayTip(true);
      else if ($('indPop') && !$('indPop').hidden) $('indPopX')?.click();
      else if (!$('vhist').hidden) $('vhistx')?.click();
      else if (!$('focus').hidden) closeFocus();
      else if (sel != null || (typeof selHouse !== 'undefined' && selHouse)) $('cardx')?.click();
      else document.body.classList.add('drawer-closed');
    }
  });

  // Update 4-season year ring & scale highlight gently on interval (zero cost per frame)
  const ring = $('yearRing'), medWrap = $('medallionWrap');
  setInterval(() => {
    if (ring && S) {
      const prog = ((S.tick % 360) + (S.minute || 0) / 1440) / 360;
      ring.setAttribute('stroke-dashoffset', (226.2 * (1 - prog)).toFixed(1));
    }
    if (medWrap) medWrap.dataset.playing = String(!!playing);
    syncScaleBtns();
  }, 250);
})();
