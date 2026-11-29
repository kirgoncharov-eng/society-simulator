/* ---------- И1: Atlas of Epochs HUD controller (scale pills, collapsible drawer, 4-season medallion, clean view) ---------- */
(() => {
  const TITLES = { chron: 'Хроника', fates: 'Судьбы', soc: 'Общества', lore: 'Предания, вера и народы', river: 'Река истории', market: 'Рынок', ctl: 'Деревни и вводные' };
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
      zoomCamera(SCALE_ZOOM[b.dataset.scale] ?? 0);
      syncScaleBtns();
    });
  }
  zoom?.addEventListener('input', syncScaleBtns);
  $('camIsland')?.addEventListener('click', syncScaleBtns);

  // Clean HUD toggle (key H)
  const toggleClean = () => document.body.classList.toggle('clean-hud');
  $('cleanBtn')?.addEventListener('click', toggleClean);
  $('exitClean')?.addEventListener('click', toggleClean);

  window.addEventListener('keydown', e => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); $('play')?.click(); }
    else if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') toggleClean();
    else if (e.key === 'Escape') {
      if (document.body.classList.contains('clean-hud')) toggleClean();
      else if (!$('vhist').hidden) $('vhistx')?.click();
      else if (!$('focus').hidden) closeFocus();
      else if (sel != null) $('cardx')?.click();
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
