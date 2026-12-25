/* ---------- И6: Интерактивное «Древо рода» и выгрузка летописи династии (Стиль В) ---------- */
// Renders a parchment multi-generation family tree (parents -> hero + spouse -> children -> grandchildren)
// inside #heroPane («Семья») and on the Dynasty Succession screen (06-dynasty-succession.jpg),
// plus «Сохранить летопись рода» plain-text saga chronicle download.

const FAMILY_TREE = (() => {
  function personById(id) {
    if (id == null || !S) return null;
    if (S._a && S._a.has(id)) return { ...S._a.get(id), _alive: true };
    if (typeof SIM !== 'undefined' && typeof SIM.personOf === 'function') {
      const p = SIM.personOf(S, id);
      if (p) return { ...p, _alive: !!(S._a && S._a.has(p.id)) };
    }
    const d = (S.dead || []).find(x => x && x.id === id);
    return d ? { ...d, _alive: false } : null;
  }

  function parentsOf(p) {
    const out = [];
    const seen = new Set();
    const push = id => {
      if (id == null || seen.has(id)) return;
      const m = personById(id);
      if (m) { seen.add(id); out.push(m); }
    };
    push(p.father);
    push(p.mother);
    if (Array.isArray(p.parents)) p.parents.forEach(push);
    return out.slice(0, 2);
  }

  function childrenOf(rootId) {
    const grown = [];
    const seen = new Set();
    const matches = o => o && (o.mother === rootId || o.father === rootId || (Array.isArray(o.parents) && o.parents.includes(rootId)));
    for (const a of (S.agents || [])) {
      if (matches(a) && !seen.has(a.id)) {
        seen.add(a.id);
        grown.push({ ...a, _alive: true });
      }
    }
    for (const d of (S.dead || [])) {
      if (matches(d) && !seen.has(d.id)) {
        seen.add(d.id);
        grown.push({ ...d, _alive: false });
      }
    }
    grown.sort((a, b) => (b._alive - a._alive) || ((b.age || 0) - (a.age || 0)));
    const small = (S.kids || []).filter(k => k && (k.mo === rootId || k.fa === rootId))
      .map(k => ({
        _small: true,
        _alive: true,
        sex: k.sex || 'm',
        name: k.name,
        age: Math.max(0, (S.tick - (k.t || 0)) / 360),
        t: k.t || 0
      }));
    return { grown, small };
  }

  function grandkidsCount(cid) {
    let n = 0;
    for (const a of (S.agents || [])) if (a.mother === cid || a.father === cid) n++;
    for (const k of (S.kids || [])) if (k && (k.mo === cid || k.fa === cid)) n++;
    return n;
  }

  function miniNodeHtml(m, opts = {}) {
    const isHero = !!opts.isHero;
    const tag = opts.roleTag || '';
    const alive = m._alive !== false;
    const isSmall = !!m._small;
    const port = !isSmall && typeof CAMP_HUD !== 'undefined' && CAMP_HUD.portraitSvg
      ? CAMP_HUD.portraitSvg(m, { tag: `ft_${opts.slot || ''}_${m.id ?? 'k'}` })
      : `<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="#ece0c4"/><circle cx="48" cy="40" r="16" fill="#dfb995" stroke="#2c241b" stroke-width="2"/><path d="M26,82 C28,62 68,62 70,82 Z" fill="${m.sex === 'f' ? '#a56d5b' : '#6c8058'}" stroke="#2c241b" stroke-width="2"/></svg>`;
    const name = isSmall && !m.name ? (m.sex === 'f' ? 'Дочь' : 'Сын') : (m.name || 'Безымянный');
    const ageTxt = typeof yearsW === 'function' ? yearsW(m.age || 0) : `${Math.floor(m.age || 0)} л.`;
    const diedYr = !alive && Number.isFinite(m.died) ? `уш. г. ${Math.floor(m.died / 360)}` : (!alive ? 'в памяти' : ageTxt);
    const gk = opts.showGrandkids && !isSmall && m.id != null ? grandkidsCount(m.id) : 0;
    const g = !isSmall && m.group != null && S._g && S._g.get(m.group);
    const extra = gk > 0 ? `детей: ${gk}` : (g && opts.showVillage ? `«${g.name}»` : '');
    const cls = `ft-node${isHero ? ' is-hero' : ''}${!alive ? ' is-dead' : ''}${isSmall ? ' is-small' : ''}`;
    const body = `<span class="ft-port">${port}${isHero ? '<i class="ft-you">Вы</i>' : !alive ? '<i class="ft-rip" title="Ушёл из жизни">✦</i>' : ''}</span>
      <span class="ft-meta">
        ${tag ? `<em class="ft-role">${esc(tag)}</em>` : ''}
        <b class="ft-name">${esc(name)}</b>
        <small class="ft-sub">${esc(diedYr)}${extra ? ` · ${esc(extra)}` : ''}</small>
      </span>`;
    if (alive && !isSmall && m.id != null) {
      return `<button type="button" class="${cls}" data-person="${m.id}" title="Открыть карточку ${esc(name)}">${body}</button>`;
    }
    return `<div class="${cls}">${body}</div>`;
  }

  function renderHtml(rootId, opts = {}) {
    const root = personById(rootId);
    if (!root) return '';
    const parents = parentsOf(root);
    const spouse = root.spouse != null ? personById(root.spouse) : null;
    const { grown, small } = childrenOf(root.id);
    const kids = [...grown.slice(0, 5), ...small.slice(0, Math.max(0, 6 - Math.min(5, grown.length)))];
    const hasLineage = parents.length > 0 || !!spouse || kids.length > 0;
    if (!hasLineage && opts.hideIfEmpty) return '';

    const parentsRow = parents.length ? `<div class="ft-gen ft-parents">
      <span class="ft-gen-lbl">Родители</span>
      <div class="ft-row">${parents.map((p, i) => miniNodeHtml(p, { slot: 'p' + i, roleTag: p.sex === 'f' ? 'Мать' : 'Отец' })).join('')}</div>
      <div class="ft-stem" aria-hidden="true"><span></span></div>
    </div>` : '';

    const coupleRow = `<div class="ft-gen ft-core">
      <div class="ft-row ft-couple">
        ${miniNodeHtml(root, { isHero: !opts.deadRoot, slot: 'root', roleTag: opts.deadRoot ? 'Ушедший герой' : 'Ваш герой' })}
        ${spouse ? `<span class="ft-knot" title="Брак">❦</span>${miniNodeHtml(spouse, { slot: 'sp', roleTag: spouse.sex === 'f' ? 'Жена' : 'Муж' })}` : ''}
      </div>
    </div>`;

    const kidsRow = kids.length ? `<div class="ft-gen ft-kids">
      <div class="ft-stem" aria-hidden="true"><span></span></div>
      <span class="ft-gen-lbl">Дети и продолжение рода (${grown.length + small.length})</span>
      <div class="ft-row ft-kids-row">${kids.map((c, i) => miniNodeHtml(c, {
        slot: 'k' + i,
        roleTag: c._small ? (c.name ? (c.sex === 'f' ? 'Дочь' : 'Сын') : 'Малое дитя') : (c.sex === 'f' ? 'Дочь' : 'Сын'),
        showVillage: true,
        showGrandkids: true
      })).join('')}</div>
      ${grown.length + small.length > kids.length ? `<p class="ft-more">И ещё ${grown.length + small.length - kids.length} в роду</p>` : ''}
    </div>` : `<p class="ft-empty">Детей пока нет — продолжить род некому.</p>`;

    return `<div class="ft-wrap${opts.compact ? ' is-compact' : ''}">${parentsRow}${coupleRow}${kidsRow}</div>`;
  }

  function exportChronicle(personId) {
    const p = personById(personId);
    if (!p || !S) return false;
    const g = p.group != null && S._g && S._g.get(p.group);
    const ep = typeof SIM !== 'undefined' && typeof SIM.epitaph === 'function'
      ? (SIM.epitaph(S, p) || SIM.epitaph(S, p.id))
      : null;
    const epTxt = ep ? (ep.text || ep) : '';
    const diedTick = (S.hero && S.hero.id === p.id && S.hero.dead) ? S.hero.dead : (p.died || S.tick);
    const bornYr = Math.max(0, Math.floor((diedTick - (p.age || 0) * 360) / 360));
    const endYr = Math.floor(diedTick / 360);
    const parents = parentsOf(p).map(x => x.name).join(' и ');
    const spouse = p.spouse != null ? personById(p.spouse) : null;
    const { grown, small } = childrenOf(p.id);
    const lines = [
      `================================================================`,
      `СТО ЗИМ — ЛЕТОПИСЬ РОДА: ${(p.name || 'Герой').toUpperCase()}`,
      `================================================================`,
      `Остров (сид): ${S.seed}`,
      `Годы жизни: г. ${bornYr} — г. ${endYr} (${Math.floor(p.age || 0)} лет)`,
      g ? `Община: «${g.name}»` : `Община: вольный путь`,
      parents ? `Родители: ${parents}` : null,
      spouse ? `Супруг(а): ${spouse.name}` : null,
      grown.length ? `Дети: ${grown.map(c => `${c.name} (${Math.floor(c.age || 0)} л.${c._alive ? '' : ', в памяти'})`).join(', ')}` : null,
      small.length ? `Малые дети: ${small.length}` : null,
      ``,
      epTxt ? `ЭПИТАФИЯ:\n«${epTxt}»\n` : null,
      `ХРОНИКА ЖИЗНИ:`
    ].filter(x => x !== null);

    const bio = Array.isArray(p.bio) ? p.bio : [];
    if (!bio.length) {
      lines.push('  Записей в летописи немного — тихая жизнь на берегу.');
    } else {
      for (const b of bio) {
        if (!b || !b[2]) continue;
        const dt = typeof SIM !== 'undefined' && typeof SIM.date === 'function'
          ? SIM.date(b[0] || 0, S.climate)
          : `год ${Math.floor((b[0] || 0) / 360)}`;
        lines.push(`  • ${dt}: ${b[2]}`);
      }
    }
    lines.push('', `Сохранено в год ${Math.floor((S.tick || 0) / 360)} саги Мглистого острова.`);

    try {
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = String(p.name || 'geroj').toLowerCase().replace(/[^a-zа-яё0-9_-]+/gi, '-');
      a.href = url;
      a.download = `letopis-roda-${slug}-g${endYr}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    } catch (e) {
      return false;
    }
  }

  return {
    renderHtml,
    exportChronicle,
    personById
  };
})();
