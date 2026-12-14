/* ---------- И4.3 (Шаг 3): Диалоги, Выбор дела, Карта причин и Смена поколения (Стиль В) ---------- */
// Transforms #focus modal screens in clean campaign mode to match:
//   - docs/assets/concept-v2/02-dialogue-mill.jpg (You left ⇄ Interlocutor right)
//   - docs/assets/concept-v2/05-event-cause-map.jpg (Scene vignette, dropcap, «Как к этому пришло» strip)
//   - docs/assets/concept-v2/06-dynasty-succession.jpg (Laurel portrait medallion, milestones ribbon, heir cards)
// Observer mode («Атлас Эпох») and src/engine/ remain 100% untouched.

const CAMP_MODALS = (() => {
  const _origChoice = typeof choiceCard === 'function' ? choiceCard : null;
  const _origYear = typeof yearCard === 'function' ? yearCard : null;
  const _origDeath = typeof heroDeath === 'function' ? heroDeath : null;
  const _origFocus = typeof focus === 'function' ? focus : null;

  function inCleanCampaign() {
    return typeof heroOn === 'function' && heroOn() && !document.body.classList.contains('full-ui');
  }
  function inCampaignOrDead() {
    return !!(S && S.hero && !S.hero.ended) && !document.body.classList.contains('full-ui');
  }

  function dropcapTitle(text) {
    const s = String(text || '').trim();
    if (!s) return '';
    const first = s[0], rest = s.slice(1);
    return `<span class="cm-dc">${esc(first)}</span>${esc(rest)}`;
  }

  /* ----- 1. Clean contour SVG icons for choice options ----- */
  const OPT_ICO = {
    rule: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8z"/></svg>',
    build: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3-3a6 6 0 0 1-7.8 7.8l-6.3 6.3a2 2 0 1 1-2.8-2.8l6.3-6.3a6 6 0 0 1 7.8-7.8z"/></svg>',
    war: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v6c0 4.6-3 7.8-7 9-4-1.2-7-4.4-7-9V6l7-3z"/></svg>',
    field: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zm0-4c3 0 5-2 5-5-3 0-5 2-5 5zm0 8c-3 0-5-2-5-5 3 0 5 2 5 5zm0-2c3 0 5-2 5-5-3 0-5 2-5 5z"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7M5 10v10h14V10"/></svg>',
    feast: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10l-1 7a4 4 0 0 1-8 0L7 4z"/></svg>',
    people: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9.5" r="2.2"/><path d="M16 14.2c2.5.4 4.5 2.5 4.5 5.3"/></svg>',
    learn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9-4.3-4.1 5.9-.9z"/></svg>'
  };

  function iconForOpt(key, label) {
    const s = `${key} ${label}`.toLowerCase();
    if (/прав|поряд|доля|закон|суд|казн/.test(s)) return OPT_ICO.rule;
    if (/амбар|мастер|мельн|изб|строй|колод|мост|лодк|острог|святил|храм|затея/.test(s)) return OPT_ICO.build;
    if (/дружин|набег|поход|войн|бой|откуп|мест/.test(s)) return OPT_ICO.war;
    if (/поле|промыс|охот|рыб|паха|жатв|зерн/.test(s)) return OPT_ICO.field;
    if (/постой|крыш|двор|дом/.test(s)) return OPT_ICO.home;
    if (/пир|посидел|свад|сват/.test(s)) return OPT_ICO.feast;
    if (/учит|мастерств|ремесл/.test(s)) return OPT_ICO.learn;
    if (/помог|сосед|собира|союз|мир|своих/.test(s)) return OPT_ICO.people;
    return OPT_ICO.star;
  }

  // Extracts compact cost/state badges from an option's prose so the eye scans it in 0.3s
  function ruPl(raw, one, few, many) {
    const n = parseFloat(String(raw).replace(',', '.'));
    if (!Number.isFinite(n)) return many;
    if (n !== Math.round(n)) return few;
    const a = Math.abs(Math.round(n)), d = a % 10, h = a % 100;
    return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  }
  function extractCostBadge(text) {
    const s = String(text || '');
    const mLogs = s.match(/(\d+(?:[.,]\d+)?)\s*(?:воз[а-я]*\s+)?бр[её]в[а-я]*/i);
    if (mLogs) return { text: `${mLogs[1]} ${ruPl(mLogs[1], 'бревно', 'бревна', 'брёвен')}`, tone: 'wood' };
    const mGrain = s.match(/(?:по\s+|за\s+|нужно\s+|отдать\s+)?(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i);
    if (mGrain) return { text: `${mGrain[1]} ${ruPl(mGrain[1], 'мера', 'меры', 'мер')}`, tone: 'grain' };
    const mDis = s.match(/недовольн[а-я]*\s+(\d+\s*из\s*\d+)/i);
    if (mDis) return { text: `недов. ${mDis[1]}`, tone: 'neutral' };
    if (/зимой не строят/i.test(s)) return { text: 'с весны', tone: 'cold' };
    if (/бесплат|без потерь|миром/i.test(s)) return { text: 'миром', tone: 'good' };
    return null;
  }

  /* ----- 2. Atmospheric watercolor-ink SVG scene banners for Event Focus (05-event-cause-map.jpg) ----- */
  function eventSceneSvg(type) {
    const t = String(type || '');
    if (/war|battle|raid|conquest|coup|revolt|revenge|feud/.test(t)) {
      return `<svg viewBox="0 0 460 112" aria-hidden="true">
        <defs><linearGradient id="es_w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#69534b"/><stop offset="100%" stop-color="#c49a74"/></linearGradient></defs>
        <rect width="460" height="112" fill="url(#es_w)"/>
        <path d="M0 78 Q120 62 240 74 T460 68 L460 112 L0 112 Z" fill="#5e5243" stroke="#2c241b" stroke-width="1.4"/>
        <path d="M88 32 Q108 16 132 14 M110 40 Q132 24 156 26 M320 36 Q340 20 366 22" fill="none" stroke="#d8cfc0" stroke-width="3.5" opacity="0.55" stroke-linecap="round"/>
        <path d="M168 90 L182 40 L204 56 L220 26 L236 56 L258 40 L272 90 Z" fill="#b44a38" opacity="0.72"/>
        <path d="M190 90 L200 54 L214 68 L224 44 L236 68 L248 54 L256 90 Z" fill="#e6a64c" opacity="0.82"/>
        <path d="M150 96 L186 24 M192 96 L156 24 M276 96 L312 24 M318 96 L282 24" stroke="#2c241b" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M180 24 L196 34 L184 44 Z M306 24 L322 34 L310 44 Z" fill="#9c3428" stroke="#2c241b" stroke-width="1.2"/>
        <rect x="0.75" y="0.75" width="458.5" height="110.5" fill="none" stroke="#4a3925" stroke-width="1.5"/>
      </svg>`;
    }
    if (/famine|drought|thirst|flood|storm|plague|cold|frost/.test(t)) {
      return `<svg viewBox="0 0 460 112" aria-hidden="true">
        <defs><linearGradient id="es_f" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5a6c75"/><stop offset="100%" stop-color="#b4c0be"/></linearGradient></defs>
        <rect width="460" height="112" fill="url(#es_f)"/>
        <path d="M0 68 Q110 52 230 66 T460 60 L460 112 L0 112 Z" fill="#638794" stroke="#2c241b" stroke-width="1.4"/>
        <path d="M18 82 Q70 70 130 84 T260 80 T400 86 T460 80" fill="none" stroke="#f2ece0" stroke-width="2.5" opacity="0.8"/>
        <path d="M40 96 Q110 86 190 98 T360 94 T450 98" fill="none" stroke="#f2ece0" stroke-width="2" opacity="0.65"/>
        <path d="M140 76 L168 58 L200 66 L192 84 Z M240 62 L292 50 L300 72 L252 80 Z" fill="#8b6942" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M60 14 L46 48 M120 10 L106 44 M186 16 L172 50 M260 12 L246 46 M336 16 L322 50 M404 12 L390 46" stroke="#dce5e8" stroke-width="1.4" opacity="0.65" stroke-linecap="round"/>
        <rect x="0.75" y="0.75" width="458.5" height="110.5" fill="none" stroke="#4a3925" stroke-width="1.5"/>
      </svg>`;
    }
    if (/wed|rite|feast|harvest|birth|build|mill|bridge/.test(t)) {
      return `<svg viewBox="0 0 460 112" aria-hidden="true">
        <defs><linearGradient id="es_h" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d8cca9"/><stop offset="100%" stop-color="#f0e2bc"/></linearGradient></defs>
        <rect width="460" height="112" fill="url(#es_h)"/>
        <circle cx="350" cy="34" r="22" fill="#e8ba58" opacity="0.75"/>
        <path d="M0 76 Q140 62 280 74 T460 68 L460 112 L0 112 Z" fill="#c7b87a" stroke="#2c241b" stroke-width="1.3"/>
        <rect x="148" y="46" width="84" height="38" fill="#a88154" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M136 48 L190 20 L244 48 Z" fill="#d8b56c" stroke="#2c241b" stroke-width="1.7"/>
        <rect x="172" y="58" width="16" height="14" fill="#f3d88e" stroke="#2c241b" stroke-width="1.3"/>
        <rect x="200" y="58" width="16" height="26" fill="#6f4f2f" stroke="#2c241b" stroke-width="1.3"/>
        <path d="M74 68 C66 54 78 38 92 40 C100 30 116 36 116 50 C124 58 114 70 100 70 Z" fill="#d9a142" stroke="#2c241b" stroke-width="1.3"/>
        <path d="M312 68 C306 54 318 40 330 42 C340 32 356 38 354 52 C362 58 352 70 338 70 Z" fill="#5e7c51" stroke="#2c241b" stroke-width="1.3"/>
        <rect x="0.75" y="0.75" width="458.5" height="110.5" fill="none" stroke="#4a3925" stroke-width="1.5"/>
      </svg>`;
    }
    // Default chronicle scroll landscape (laws, customs, oaths, omens)
    return `<svg viewBox="0 0 460 112" aria-hidden="true">
      <defs><linearGradient id="es_d" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c9d4d4"/><stop offset="100%" stop-color="#e9dfc6"/></linearGradient></defs>
      <rect width="460" height="112" fill="url(#es_d)"/>
      <path d="M0 74 Q115 58 230 70 T460 64 L460 112 L0 112 Z" fill="#b9be9b" stroke="#2c241b" stroke-width="1.3"/>
      <path d="M0 90 Q130 80 260 92 T460 86 L460 112 L0 112 Z" fill="#8bb0bd" opacity="0.68"/>
      <path d="M188 78 L196 34 L214 30 L220 78 Z M234 80 L240 24 L262 22 L268 80 Z M282 78 L288 38 L302 36 L306 78 Z" fill="#9a988e" stroke="#2c241b" stroke-width="1.5"/>
      <rect x="0.75" y="0.75" width="458.5" height="110.5" fill="none" stroke="#4a3925" stroke-width="1.5"/>
    </svg>`;
  }

  /* ----- 3. Helper: Hero mini-resources strip for left portrait in dialogues ----- */
  function heroResourcesMini(a) {
    const grain = typeof measW === 'function' ? measW(a.wealth) : `${Math.round(a.wealth || 0)} мер`;
    const logs = S.hero && S.hero.logs ? ` · ${Math.round(S.hero.logs)} брёвен` : '';
    return `У вас: ${grain}${logs}`;
  }

  function relationBadgeFor(h, who) {
    if (!h || !who) return { label: 'Собеседник', tone: 'neutral', mood: 'neutral' };
    if (h.spouse === who.id) return { label: who.sex === 'f' ? 'Ваша жена' : 'Ваш муж', tone: 'gold', mood: 'friend' };
    const b = (who.bonds && who.bonds[h.id]) || (h.bonds && h.bonds[who.id]);
    if (b) {
      if (b[0] === 'enemy') return { label: 'Ваш враг', tone: 'bad', mood: 'foe' };
      if (b[0] === 'rival') return { label: who.sex === 'f' ? 'Ваша соперница' : 'Ваш соперник', tone: 'bad', mood: 'foe' };
      if (b[0] === 'friend' || b[0] === 'sworn') return { label: 'Ваш друг', tone: 'good', mood: 'friend' };
      if (b[0] === 'love') return { label: 'Возлюбленные', tone: 'gold', mood: 'friend' };
    }
    const t = (who.trust && who.trust[h.id]) || 0;
    if (t <= -0.15) return { label: who.sex === 'f' ? 'Недоверчива к вам' : 'Недоверчив к вам', tone: 'bad', mood: 'foe' };
    if (t >= 0.25) return { label: 'Доверяет вам', tone: 'good', mood: 'friend' };
    return { label: who.group === h.group ? 'Из вашей общины' : 'Из соседей', tone: 'neutral', mood: 'neutral' };
  }

  function personRoleLine(a) {
    const g = a && a.group != null && S._g.get(a.group);
    const role = !g ? 'Одиночка' : a.role === 'leader' ? `Вождь «${g.name}»` : a.role === 'retainer' ? 'Дружинник' : `${a.sex === 'f' ? 'Общинница' : 'Общинник'} «${g.name}»`;
    return `${role}, ${typeof yearsW === 'function' ? yearsW(a.age) : Math.floor(a.age) + ' л.'}`;
  }

  /* ----- 4. Override choiceCard (Dialogue 02 + Compact 2-col Grid for Season/Choices) ----- */
  if (_origChoice) {
    choiceCard = function (x) {
      if (!inCleanCampaign() || !x) return _origChoice(x);

      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      CHOICE.shown.add(x.id); CHOICE.open = x.id;
      const box = $('focus'); box.style.setProperty('--c', C.slate);
      const isPlace = x.k === 'place';
      box.classList.toggle('dock-side', isPlace);
      box.classList.toggle('cm-wide', !isPlace);
      if (isPlace && typeof placeLook === 'function') placeLook(x);

      const h = heroA();
      const who = x.who != null && S._a && S._a.get(x.who);
      const days = Number.isFinite(x.left) ? Math.max(1, Math.round(x.left)) : 3;
      const def = (x.opts.find(o => o[0] === x.def) || [])[1] || '';
      const whyList = (x.why || []).filter(Boolean);

      // A) Dialogue with a specific person: concept-v2/02-dialogue-mill.jpg
      if (who && who.id !== h?.id && !isPlace) {
        const rel = relationBadgeFor(h, who);
        const heroPort = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(h, { tag: 'dlgH' }) : '';
        const whoPort = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(who, { tag: 'dlgW', mood: rel.mood }) : '';
        const speech = whyList[0] || '';
        const tags = whyList.slice(1);

        const optsHtml = x.opts.map(([k, label, then], idx) => {
          const badge = extractCostBadge(then);
          const isMain = idx === 0;
          return `<button type="button" class="cm-opt-row${isMain ? ' primary' : ''}${k === x.def ? ' is-def' : ''}" data-ask-opt="${x.id}:${k}">
            <div class="cm-opt-top"><b>${esc(label)}</b>${badge ? `<span class="cm-cost tone-${badge.tone}">${esc(badge.text)}</span>` : ''}</div>
            ${then ? `<span class="cm-opt-sub">${esc(then)}</span>` : ''}
          </button>`;
        }).join('');

        box.innerHTML = `<div class="cm-modal cm-dialogue">
          <button type="button" class="cm-x" id="go" aria-label="Отложить разговор" title="Отложить разговор">×</button>
          <div class="cm-title-orn"><h3>${dropcapTitle(x.title)}</h3></div>
          <div class="cm-duet">
            <div class="cm-side cm-you">
              <span class="cm-you-flag">Вы</span>
              <div class="cm-dframe gold">${heroPort}</div>
              <b class="cm-dname">${esc(h ? h.name : '')}</b>
              <span class="cm-drole">${esc(personRoleLine(h))}</span>
              <span class="cm-dres">${esc(heroResourcesMini(h))}</span>
            </div>
            <div class="cm-side cm-other">
              <button type="button" class="cm-dframe plain" data-person="${who.id}" title="Открыть карточку ${esc(who.name)}">${whoPort}</button>
              <b class="cm-dname">${esc(who.name)}</b>
              <span class="cm-drole">${esc(personRoleLine(who))}</span>
              <span class="ci-rel tone-${rel.tone}">${esc(rel.label)}</span>
            </div>
          </div>
          ${speech ? `<div class="cm-speech"><p>${esc(speech)}</p></div>` : ''}
          ${tags.length ? `<div class="cm-why-tags"><span class="cm-kicker">Что важно учесть</span><div>${tags.map(t => `<span class="cm-wtag">${esc(t)}</span>`).join('')}</div></div>` : ''}
          <div class="cm-ans">
            <span class="cm-kicker">Ваш ответ</span>
            <div class="cm-opt-stack">${optsHtml}</div>
          </div>
          <div class="cm-foot">
            <span>Если не решите за ${esc(typeof dayWord === 'function' ? dayWord(days) : days + ' дн.')}, будет: «${esc(def)}».</span>
            <button type="button" class="cm-link" data-cm-close>Отложить разговор</button>
          </div>
        </div>`;
        box.hidden = false;
        const close = () => { box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null; if (typeof heroGuideRender === 'function') heroGuideRender(true); };
        $('go').onclick = close;
        box.querySelector('[data-cm-close]')?.addEventListener('click', close);
        return;
      }

      // B) Place selection (КМ9.2, dock-side) or Season / General choice (compact 2-column grid)
      const useGrid = !isPlace && x.opts.length >= 3;
      const keepHtml = x.k === 'season'
        ? `<label class="cm-keep"><input type="checkbox" id="askKeep"${CHOICE.keep ? ' checked' : ''}><span><b>Держаться этого дела</b> — позовём при перемене, беде или малом запасе</span></label>`
        : '';

      const optsHtml = x.opts.map(([k, label, then], idx) => {
        const badge = extractCostBadge(then);
        const ico = iconForOpt(k, label);
        return `<button type="button" class="cm-card-opt${idx === 0 && !useGrid ? ' primary' : ''}${k === x.def ? ' is-def' : ''}" data-ask-opt="${x.id}:${k}">
          <div class="cm-co-head">
            <span class="cm-co-ico">${isPlace ? `<i>${idx + 1}</i>` : ico}</span>
            <b>${esc(label)}</b>
            ${badge ? `<span class="cm-cost tone-${badge.tone}">${esc(badge.text)}</span>` : ''}
          </div>
          ${then ? `<span class="cm-co-sub">${esc(then)}</span>` : ''}
        </button>`;
      }).join('');

      box.innerHTML = `<div class="cm-modal${isPlace ? ' cm-place-pick' : ''}">
        <button type="button" class="cm-x" id="go" aria-label="Подумать потом" title="Подумать потом">×</button>
        <div class="cm-eyebrow">${x.k === 'season' ? 'Дело на сезон' : isPlace ? 'Выбор места на карте' : 'Решать вам'}</div>
        <h3 class="cm-h3">${dropcapTitle(x.title)}</h3>
        ${whyList.length ? `<div class="cm-ctx">${whyList.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
        <div class="${useGrid ? 'cm-grid' : 'cm-opt-stack'}">${optsHtml}</div>
        ${keepHtml}
        <div class="cm-foot">
          <span>Через ${esc(typeof dayWord === 'function' ? dayWord(days) : days + ' дн.')} решится само: «${esc(def)}».</span>
          <button type="button" class="cm-link" data-cm-close>Подумать потом</button>
        </div>
      </div>`;
      box.hidden = false;
      const close = () => { box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null; if (typeof heroGuideRender === 'function') heroGuideRender(true); };
      $('go').onclick = close;
      box.querySelector('[data-cm-close]')?.addEventListener('click', close);
    };
  }

  /* ----- 5. Override focus() — Event & Cause Chain Strip (concept-v2/05-event-cause-map.jpg) ----- */
  function buildCauseStrip(root) {
    if (typeof collectCauses !== 'function') return [];
    const { events } = collectCauses(root);
    const ordered = [...events.values()].sort((a, b) => (a.t - b.t) || (a.id - b.id));
    if (ordered.length <= 1) return [];
    // Pick up to 3 steps: earliest cause, middle/previous, and current event
    if (ordered.length <= 3) return ordered;
    return [ordered[0], ordered[ordered.length - 2], ordered[ordered.length - 1]];
  }

  if (_origFocus) {
    focus = function (e, pause, causeRoot) {
      if (!inCleanCampaign() || !e) return _origFocus(e, pause, causeRoot);

      focusEv = e;
      if (pause) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); }
      if (e.x !== undefined && e.x !== null) {
        const z = 1.9; vt = { x: e.x, y: e.y + 150 / z, z };
        if (!V3.on) $('camZoom').value = Math.round(100 * Math.log(z) / Math.log(5));
        fly3D(e.x, e.y);
      } else vt = { x: 500, y: 500, z: 1 };

      const box = $('focus');
      box.style.setProperty('--c', typeColor(e.type, 1, e.hue));
      box.classList.remove('dock-side');
      box.classList.add('cm-wide');

      const root = causeRoot || e;
      const strip = buildCauseStrip(root);
      const hasMap = root.causes?.some(id => id < root.id && visibleEvent(id));
      const ico = typeof eventIcon === 'function' ? eventIcon(e) : { label: 'Событие' };
      const gName = (e.gs && e.gs[0] != null && S._g.get(e.gs[0])) ? S._g.get(e.gs[0]).name : '';

      const stripHtml = strip.length ? `<div class="cm-sec">
        <span class="cm-kicker">Как к этому пришло</span>
        <div class="cm-chain">${strip.map((ev, i) => {
          const isCur = ev.id === e.id;
          const short = ev.text.length > 52 ? ev.text.slice(0, 50) + '…' : ev.text;
          return `${i > 0 ? '<span class="cm-arr">→</span>' : ''}<button type="button" class="cm-cnode${isCur ? ' cur' : ''}" data-ev="${ev.id}" title="${esc(ev.text)}">
            <b>г. ${Math.floor((ev.t || 0) / 360)}</b><span>${esc(short)}</span>
          </button>`;
        }).join('')}</div>
      </div>` : '';

      const mapHtml = hasMap ? `<details id="causeMap" class="cause-map"${causeRoot ? ' open' : ''}>
        <summary>Полная карта причин</summary><div class="cause-viewport" role="region" aria-label="Карта причин" tabindex="0"></div>
        <p class="who cause-more" hidden>На карте ближайшие причины.</p></details>` : '';

      const peopleHtml = typeof eventPeople === 'function' ? eventPeople(e) : '';

      box.innerHTML = `<div class="cm-modal cm-event">
        <button type="button" class="cm-x" id="cmEvX" aria-label="Закрыть">×</button>
        <div class="cm-scene-wrap">
          ${eventSceneSvg(e.type)}
          <span class="cm-wax-seal" aria-hidden="true">❖</span>
        </div>
        <div class="cm-ev-meta">${esc(typeof eventDate === 'function' ? eventDate(e) : '')}${gName ? ` · «${esc(gName)}»` : ''} · ${esc(ico.label || 'Событие')}</div>
        <h3 class="cm-h3 cm-ev-title">${dropcapTitle(e.text)}</h3>
        ${e.why ? `<p class="cm-ev-why">«${esc(e.why)}»</p>` : ''}
        ${stripHtml}
        ${peopleHtml}
        ${mapHtml}
        <div class="cm-ev-acts">
          <button type="button" class="cm-btn-primary" id="go">${playing ? 'Закрыть' : 'Дальше'}</button>
        </div>
      </div>`;
      box.hidden = false;

      const close = () => { box.classList.remove('cm-wide'); closeFocus(); if (!playing) { playing = true; syncPlay(); } };
      $('go').onclick = close;
      $('cmEvX').onclick = close;

      for (const button of box.querySelectorAll('[data-event-person]')) button.onclick = () => {
        const pid = +button.dataset.eventPerson;
        focusEv = null; box.hidden = true; box.classList.remove('cm-wide');
        lastStop = performance.now();
        if (typeof startPersonFollow === 'function') startPersonFollow(pid);
        else { sel = pid; followVillage = directed = null; follow = true; card(); }
      };
      for (const details of box.querySelectorAll('[data-event-fate]')) details.addEventListener('toggle', () => {
        if (!details.open || details.lastElementChild.hasChildNodes()) return;
        const person = fateById(+details.dataset.eventFate);
        if (person) details.lastElementChild.innerHTML = arcsHtml(person.goals, true) + storyText(person, true);
      });
      if (hasMap) {
        const details = $('causeMap'), viewport = details.querySelector('.cause-viewport');
        const render = () => drawCauseMap(viewport, root, e);
        details.addEventListener('toggle', () => { if (details.open && !viewport.firstChild) render(); });
        viewport.onclick = event => {
          const button = event.target.closest('[data-cause-node]');
          const node = button && visibleEvent(+button.dataset.causeNode);
          if (!node || node.id === e.id) return;
          focus(node, true, root);
        };
        if (details.open) render();
      }
    };
  }

  /* ----- 6. Override yearCard — Clean Parchment Year Chronicle ----- */
  if (_origYear) {
    yearCard = function (a, s0) {
      if (!inCleanCampaign() || !a || !s0) return _origYear(a, s0);

      const s1 = heroSnap(a);
      const lines = (a.bio || []).filter(b => b[0] >= s0.y * 360 && b[0] < s1.y * 360).slice(-6);
      const diff = (v, suffix = '') => v > 0.05 ? `<i class="up">+${Math.round(v * 10) / 10}${suffix}</i>` : v < -0.05 ? `<i class="down">−${Math.round(Math.abs(v) * 10) / 10}${suffix}</i>` : '';
      const repWord = (typeof HERO_REP !== 'undefined' && HERO_REP[Math.min(3, Math.floor((s1.rep + 1) / 2 * 4))]) || 'обычная';

      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      const box = $('focus'); box.style.setProperty('--c', C.slate);
      box.classList.remove('dock-side');
      box.classList.add('cm-wide');

      const port = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(a, { tag: 'yr' }) : '';
      const g = a.group && S._g.get(a.group);

      box.innerHTML = `<div class="cm-modal cm-year">
        <div class="cm-yr-head">
          <div class="cm-dframe gold small">${port}</div>
          <div>
            <div class="cm-eyebrow">Год ${s0.y} позади · ${esc(yearsW(a.age))}</div>
            <h3 class="cm-h3">${esc(a.name)}${g ? ` из «${esc(g.name)}»` : ''}</h3>
          </div>
        </div>
        <div class="cm-stats-row">
          <div class="cm-stat"><span>Запас</span><b>${esc(measW(s1.w))}</b>${diff(s1.w - s0.w)}</div>
          <div class="cm-stat"><span>Слава</span><b>${esc(repWord.replace(/^о вас /, ''))}</b></div>
          <div class="cm-stat"><span>Друзья</span><b>${s1.f}</b>${diff(s1.f - s0.f)}</div>
          <div class="cm-stat"><span>Враги</span><b>${s1.e}</b>${s1.e !== s0.e ? `<i class="${s1.e > s0.e ? 'down' : 'up'}">${s1.e > s0.e ? '+' : '−'}${Math.abs(s1.e - s0.e)}</i>` : ''}</div>
        </div>
        <div class="cm-sec">
          <span class="cm-kicker">Что принес год</span>
          ${lines.length ? `<ul class="cm-yr-list">${lines.map(b => `<li>${esc(b[2])}</li>`).join('')}</ul>` : '<p class="cm-quiet">Тихий год: работа, жатва и зима без потрясений.</p>'}
        </div>
        <div class="cm-ev-acts">
          <button type="button" class="cm-btn-primary" id="go">Жить дальше</button>
          <button type="button" class="cm-btn-sec" id="ff">До следующей вести »</button>
        </div>
      </div>`;
      box.hidden = false;
      $('go').onclick = () => { box.hidden = true; box.classList.remove('cm-wide'); lastStop = performance.now(); playing = true; syncPlay(); };
      $('ff').onclick = () => { box.hidden = true; box.classList.remove('cm-wide'); fastForward(); };
    };
  }

  /* ----- 7. Override heroDeath — Dynasty Succession Screen (concept-v2/06-dynasty-succession.jpg) ----- */
  if (_origDeath) {
    heroDeath = function () {
      if (!inCampaignOrDead()) return _origDeath();
      const H = S.hero, p = SIM.personOf(S, H.id);
      if (!p) return _origDeath();

      HERO_UI.deathSeen = H.since;
      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      const ep = SIM.epitaph ? (SIM.epitaph(S, p) || SIM.epitaph(S, H.id)) : null;
      const epTxt = ep ? (ep.text || ep) : '';
      const heirs = S.agents.filter(o => o.mother === H.id || o.father === H.id || (o.parents && o.parents.includes(H.id)));
      const small = typeof heroSmall === 'function' ? heroSmall(H.id) : [];

      const box = $('focus'); box.style.setProperty('--c', C.ink);
      document.body.classList.add('camp-setup'); // keep parchment Style V & hide observer panels during succession
      box.classList.remove('dock-side');
      box.classList.add('cm-wide');

      const bornYr = Math.max(0, Math.floor(((H.dead || S.tick) - (p.age || 40) * 360) / 360));
      const diedYr = Math.floor((H.dead || S.tick) / 360);
      const deadPort = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg({ ...p, age: Math.max(p.age || 58, 58) }, { tag: 'dead' }) : '';

      // Pick up to 3 notable milestones from p.bio for the ribbon
      const milestones = (p.bio || []).filter(b => b && b[2] && !/Приплыва|Рождается/.test(b[2])).slice(-3)
        .map(b => `${b[2].length > 34 ? b[2].slice(0, 32) + '…' : b[2]} · г. ${Math.floor((b[0] || 0) / 360)}`);

      const heirCard = (c, idx) => {
        const port = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(c, { tag: 'hr' + c.id }) : '';
        const g = c.group != null && S._g.get(c.group);
        const kids = S.agents.filter(o => o.mother === c.id || o.father === c.id).length + (S.kids || []).filter(k => k.mo === c.id || k.fa === c.id).length;
        const tags = [];
        if (typeof SIM.word === 'function') {
          const w1 = SIM.word('ambition', c.ambition, c)?.split(',')[0];
          const w2 = SIM.word('coop', c.coop, c)?.split(',')[0];
          if (w1) tags.push(w1[0].toUpperCase() + w1.slice(1));
          if (w2) tags.push(w2[0].toUpperCase() + w2.slice(1));
        }
        return `<button type="button" class="cm-heir-card${idx === 0 ? ' primary' : ''}" data-hero-heir="${c.id}">
          ${idx === 0 ? '<span class="cm-heir-crown" title="Старший наследник">♛</span>' : ''}
          <div class="cm-dframe ${idx === 0 ? 'gold' : 'plain'}">${port}</div>
          <b class="cm-hname">${esc(c.name)} · ${esc(yearsW(c.age))}</b>
          <span class="cm-hrole">${c.sex === 'f' ? 'Дочь' : 'Сын'}${g ? ` · «${esc(g.name)}»` : ''}</span>
          ${tags.length ? `<div class="cm-htags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          <ul class="cm-hlist">
            <li>Запас: ${esc(measW(c.wealth))}${c.house ? ' · свой дом' : ''}</li>
            <li>Семья: ${c.spouse ? `${sexW(c, 'женат', 'замужем')}${kids ? `, детей: ${kids}` : ''}` : sexW(c, 'не женат', 'не замужем')}</li>
          </ul>
          <span class="cm-hcta">Продолжить за ${esc(c.name)}</span>
        </button>`;
      };

      const smallHtml = small.length ? `<div class="cm-sec">
        <span class="cm-kicker">${heirs.length ? 'Или ждать взросления малых' : 'Остались малые дети'}</span>
        <div class="cm-small-heirs">${small.map(k => `<button type="button" class="cm-opt-row" data-hero-wait="${k.t}:${k.sex}">
          <div class="cm-opt-top"><b>${k.sex === 'f' ? 'Дочь' : 'Сын'}, ${esc(yearsW((S.tick - k.t) / 360))}</b></div>
          <span class="cm-opt-sub">${esc(typeof smallFuture === 'function' ? smallFuture(k) : '')}</span>
        </button>`).join('')}</div>
      </div>` : '';

      box.innerHTML = `<div class="cm-modal cm-dynasty">
        <div class="cm-laurel-wrap">
          <svg class="cm-laurel" viewBox="0 0 140 100" aria-hidden="true">
            <path d="M32 82 C16 64 16 32 38 16 M28 70 L18 66 M24 56 L14 54 M26 42 L17 40 M31 29 L24 25" fill="none" stroke="#a67930" stroke-width="2" stroke-linecap="round"/>
            <path d="M108 82 C124 64 124 32 102 16 M112 70 L122 66 M116 56 L126 54 M114 42 L123 40 M109 29 L116 25" fill="none" stroke="#a67930" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <div class="cm-dead-port">${deadPort}</div>
        </div>
        <h3 class="cm-dyn-title">Путь ${esc(typeof SIM.nameCase === 'function' ? SIM.nameCase(p, 'genitive') : p.name)} завершён</h3>
        <p class="cm-dyn-sub">г. ${bornYr} – г. ${diedYr}${p.role === 'leader' ? ' · Глава общины' : ''}</p>
        ${milestones.length ? `<div class="cm-ribbon">${milestones.map(m => `<span>${esc(m)}</span>`).join('<i>•</i>')}</div>` : ''}
        ${epTxt ? `<p class="cm-epitaph">«${esc(epTxt)}»</p>` : ''}
        ${H.waitHeir && HERO_UI.heirLost === H.since ? '<p class="cm-warn-line">Наследник не дожил до взрослых лет.</p>' : ''}
        ${heirs.length ? `<div class="cm-sec"><span class="cm-kicker">Кто продолжит род</span><div class="cm-heirs-grid">${heirs.slice(0, 4).map(heirCard).join('')}</div></div>` : ''}
        ${smallHtml}
        ${!heirs.length && !small.length ? `<div class="cm-sec"><p class="cm-quiet">Род прервался. Мир продолжает жить без вас.</p><div class="cm-ev-acts"><button type="button" class="cm-btn-primary" data-camp="title">На титульный экран</button><button type="button" class="cm-btn-sec" data-hero-end>Наблюдать за островом</button></div></div>` : ''}
      </div>`;
      box.hidden = false;
    };
  }

  return { eventSceneSvg, dropcapTitle };
})();
