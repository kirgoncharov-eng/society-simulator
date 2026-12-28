/* ---------- И6: Иллюстрированный Совет сезона, Диалоги, Карта причин, Страница года и Смена поколения (Стиль В) ---------- */
// Transforms #focus modal screens and #campAsks in clean campaign mode to match:
//   - docs/assets/concept-v2/02-dialogue-mill.jpg (You left ⇄ Interlocutor right, speech tail, motives, give⇄take)
//   - docs/assets/concept-v2/05-event-cause-map.jpg (16 watercolor vignettes, wax seal, «Как к этому пришло», participant chips)
//   - docs/assets/concept-v2/06-dynasty-succession.jpg (Oak-laurel medallion, milestones ribbon, heirs, family tree, chronicle export)
//   - СХ.3 «Совет сезона» (unified illustrated council scroll with portraits, statuses & map-peek; preserves all test selectors!)
// Observer mode («Атлас Эпох») and src/engine/ remain 100% untouched.

const CAMP_MODALS = (() => {
  const _origChoice = typeof choiceCard === 'function' ? choiceCard : null;
  const _origCouncil = typeof councilCard === 'function' ? councilCard : null;
  const _origSideRow = typeof sideRowHtml === 'function' ? sideRowHtml : null;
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

  function corners() {
    return typeof CHRONICLE_ART !== 'undefined' ? CHRONICLE_ART.cornersHtml() : '';
  }

  function eventSceneSvg(typeOrEv) {
    if (typeof CHRONICLE_ART !== 'undefined') {
      const e = typeof typeOrEv === 'string' ? { type: typeOrEv } : (typeOrEv || {});
      return CHRONICLE_ART.sceneForEvent(e, S);
    }
    return '';
  }

  /* ----- 1. Clean contour SVG icons for choice options & seasons ----- */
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

  const SEASON_GLYPH = ['❄', '🌱', '☀', '🍂'];
  const SEASON_NAMES = ['Зима', 'Весна', 'Лето', 'Осень'];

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
    if (mLogs) return { text: `${mLogs[1]} ${ruPl(mLogs[1], 'воз', 'воза', 'возов')} леса`, tone: 'wood' };
    const mGrain = s.match(/(?:по\s+|за\s+|нужно\s+|отдать\s+)?(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i);
    if (mGrain) return { text: `${mGrain[1]} ${ruPl(mGrain[1], 'мера', 'меры', 'мер')}`, tone: 'grain' };
    const mDis = s.match(/недовольн[а-я]*\s+(\d+\s*из\s*\d+)/i);
    if (mDis) return /^0/.test(mDis[1]) ? null : { text: `недовольны ${mDis[1]}`, tone: 'neutral' };
    if (/зимой не строят/i.test(s)) return { text: 'с весны', tone: 'cold' };
    if (/бесплат|без потерь|миром/i.test(s)) return { text: 'миром', tone: 'good' };
    return null;
  }

  /* ----- 2. Structured «Вы отдаёте ⇄ Вы получаете» exchange preview (02-dialogue-mill.jpg) ----- */
  function extractExchangeTerms(x) {
    if (!x || !Array.isArray(x.opts) || !x.opts.length) return null;
    const first = x.opts[0];
    const title = String(x.title || '');
    const optTxt = `${first[1] || ''} ${first[2] || ''}`;
    const termsTxt = `${title} ${optTxt}`;
    const give = [], get = [];

    if (x.k === 'lodge') { // ИВ0: the hero asks for a roof — he pays, the host gives the roof
      const r = Number.isFinite(x.rent) ? String(x.rent).replace('.', ',') : null;
      give.push(r ? `${r} ${ruPl(r, 'мера', 'меры', 'мер')} зерна в год` : 'Плата зерном каждый год');
      const host = x.O != null && S._a.get(x.O);
      get.push(host ? `Крыша в избе ${SIM.nameCase(host, 'genitive')}` : 'Крыша над головой');
      get.push('Зимой не в шалаше');
    } else if (/постой/i.test(title)) {
      give.push('Кров в вашей избе');
      const mG = title.match(/(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i) || optTxt.match(/(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i);
      get.push(mG ? `${mG[1]} ${ruPl(mG[1], 'мера', 'меры', 'мер')} зерна в год` : 'Плата зерном каждый год');
      get.push('Благодарность и доверие');
    } else if (/исполу|урожай пополам/i.test(title)) {
      give.push('Поле на сезон');
      get.push('Половина урожая после жатвы');
      get.push('Укрепление связи');
    } else if (x.k === 'pledge' || /заклад/i.test(title)) {
      const mG = title.match(/(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i) || optTxt.match(/(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i);
      give.push(mG ? `${mG[1]} ${ruPl(mG[1], 'мера', 'меры', 'мер')} зерна сейчас` : 'Зерно в долг');
      get.push('Заклад двора или поля');
      get.push('Обязательство соседа');
    } else if (x.k === 'ryadIn') {
      const mG = termsTxt.match(/(\d+(?:[.,]\d+)?)\s*мер[а-я]*/i);
      const mL = termsTxt.match(/(\d+(?:[.,]\d+)?)\s*(?:воз[а-я]*\s+)?бр[её]в[а-я]*/i);
      const mD = termsTxt.match(/(\d+)\s*дн[яей]*/i);
      if (mG) give.push(`${mG[1]} ${ruPl(mG[1], 'мера', 'меры', 'мер')} зерна`);
      if (mL) give.push(`${mL[1]} ${ruPl(mL[1], 'бревно', 'бревна', 'брёвен')}`);
      if (mD) give.push(`${mD[1]} дн. работы`);
      if (!give.length) give.push('Условия по ряду');
      if (/мельниц|помол/i.test(termsTxt)) get.push('Доля помола после жатвы');
      else if (/поле|урож/i.test(termsTxt)) get.push('Доля урожая с поля');
      else get.push('Выгода по уговору');
      get.push('Укрепление связи');
    } else {
      const mG = optTxt.match(/(?:отдать|отдадите|уйдёт|минус|−|-)\s*(\d+(?:[.,]\d+)?)\s*мер/i);
      const mL = optTxt.match(/(\d+(?:[.,]\d+)?)\s*(?:воз[а-я]*\s+)?бр[её]в/i);
      if (mG) give.push(`${mG[1]} ${ruPl(mG[1], 'мера', 'меры', 'мер')} зерна`);
      if (mL) give.push(`${mL[1]} ${ruPl(mL[1], 'воз', 'воза', 'возов')} брёвен`);
      if (give.length) {
        if (/довер|друг|обязан|поддерж|слава|уваж/i.test(optTxt)) get.push('Доверие и добрая слава');
        if (/долг|верн|зерн|выгод/i.test(optTxt)) get.push('Обязательство в вашу пользу');
        if (!get.length) get.push('Ответное расположение');
      }
    }
    if (!give.length || !get.length) return null;
    return { give: give.slice(0, 2), get: get.slice(0, 2) };
  }

  /* ----- 3. Hero resources, relations & motive tag helpers ----- */
  function heroResourcesMini(a) {
    if (!a) return '';
    const grain = typeof measW === 'function' ? measW(a.wealth) : `${Math.round(a.wealth || 0)} мер`;
    const logs = S.hero && S.hero.logs >= 0.05 ? ` · ${S.hero.logs.toFixed(1).replace('.', ',')} воза брёвен` : '';
    const roof = ` · ${heroRoofWords().low}`; // ИВ0
    return `У вас: ${grain}${logs}${roof}`;
  }

  // a bond is [kind, day, strength, why, …]: the note is the why
  function bondNote(b) { return typeof b[3] === 'string' ? b[3] : ''; }
  function relationBadgeFor(h, who) {
    if (!h || !who) return { label: 'Собеседник', tone: 'neutral', mood: 'neutral' };
    if (h.spouse === who.id) return { label: who.sex === 'f' ? 'Ваша жена' : 'Ваш муж', tone: 'gold', mood: 'friend' };
    if (who.mother === h.id || who.father === h.id) return { label: who.sex === 'f' ? 'Ваша дочь' : 'Ваш сын', tone: 'gold', mood: 'friend' };
    if (h.mother === who.id || h.father === who.id) return { label: who.sex === 'f' ? 'Ваша мать' : 'Ваш отец', tone: 'gold', mood: 'friend' };
    const b = (who.bonds && who.bonds[h.id]) || (h.bonds && h.bonds[who.id]);
    if (b) {
      if (b[0] === 'enemy') return { label: 'Ваш враг', tone: 'bad', mood: 'foe', note: bondNote(b) };
      if (b[0] === 'rival') return { label: who.sex === 'f' ? 'Ваша соперница' : 'Ваш соперник', tone: 'bad', mood: 'foe', note: bondNote(b) };
      if (b[0] === 'friend' || b[0] === 'sworn') return { label: b[0] === 'sworn' ? (who.sex === 'f' ? 'Названая сестра' : 'Названый брат') : who.sex === 'f' ? 'Ваша подруга' : 'Ваш друг', tone: 'good', mood: 'friend', note: bondNote(b) };
      if (b[0] === 'love') return { label: 'Возлюбленные', tone: 'gold', mood: 'friend', note: bondNote(b) };
      if (b[0] === 'debt') return { label: !(who.bonds && who.bonds[h.id]) ? 'Вы в долгу' : who.sex === 'f' ? 'Обязана вам' : 'Обязан вам', tone: 'warn', mood: 'neutral', note: bondNote(b) };
    }
    const t = (who.trust && who.trust[h.id]) || 0;
    if (t <= -0.15) return { label: who.sex === 'f' ? 'Недоверчива к вам' : 'Недоверчив к вам', tone: 'bad', mood: 'foe' };
    if (t >= 0.25) return { label: 'Доверяет вам', tone: 'good', mood: 'friend' };
    if (who.role === 'leader' && who.group === h.group) return { label: 'Глава вашей деревни', tone: 'gold', mood: 'neutral' };
    const sea = SIM.seaWord(S, who); if (sea) return { label: sea.label, tone: 'neutral', mood: 'neutral' }; // from over the sea: not a neighbour
    return { label: who.group === h.group ? 'Из вашей общины' : 'Из соседей', tone: 'neutral', mood: 'neutral' };
  }

  function motiveTone(txt) {
    const s = String(txt || '').toLowerCase();
    if (/враг|ссор|обид|недовер|голод|бед|долг|риск|боит|мор|зима|шалаш/.test(s)) return 'bad';
    if (/довер|друг|родн|помог|благодар|верн|добр/.test(s)) return 'good';
    return 'warn';
  }

  function personRoleLine(a) {
    if (!a) return '';
    const g = a.group != null && S._g.get(a.group);
    const sea = !g && SIM.seaWord(S, a), role = sea && sea.role ? sea.role : !g ? 'Одиночка' : a.role === 'leader' ? `Вождь «${g.name}»` : a.role === 'retainer' ? 'Дружинник' : a.role === 'priest' ? 'Жрец' : `${a.sex === 'f' ? 'Общинница' : 'Общинник'} «${g.name}»`;
    return `${role}, ${typeof yearsW === 'function' ? yearsW(a.age) : Math.floor(a.age) + ' л.'}`;
  }

  function seasonChoiceOptionsHtml(x, isPlace) {
    const useGrid = !isPlace && x.opts.length >= 3;
    const h = heroA(), first = seasonFirst(x, h);
    const cards = x.opts.map(([k, label, then], idx) => {
      let badge = extractCostBadge(then);
      if (x.k === 'season' && k === 'raid') { const w = String(then).match(/(перевес за вами|силы скорее за вами|силы почти равны|они сильнее)/); badge = w ? { text: w[1], tone: 'neutral' } : null; } // the grain named there is theirs, not a price
      if (x.k === 'season' && k === 'roof') { // ИВ0: the stage of his own house, as on the HUD
        const rr = heroRoofWords().r, b = rr && rr.live !== 'own' ? rr.build : null;
        if (b) badge = { text: b.stage === 'ready' ? 'изба готова' : b.stage === 'frame' ? `сруб ${b.pct}\u00A0%` : b.stage === 'enough' ? 'леса хватает' : `${b.logs.toFixed(1).replace('.', ',')}/${b.need} возов`, tone: 'wood' };
        else if (rr && rr.live !== 'own') badge = { text: 'первая крыша', tone: 'wood' };
      }
      const ico = iconForOpt(k, label);
      return `<button type="button" class="cm-card-opt${k === x.def ? ' is-def' : ''}" data-ask-opt="${x.id}:${k}">
        <div class="cm-co-head">
          <span class="cm-co-ico">${isPlace ? `<i>${idx + 1}</i>` : ico}</span>
          <b>${esc(label)}</b>
          ${badge ? `<span class="cm-cost tone-${badge.tone}">${esc(badge.text)}</span>` : ''}
        </div>
        ${then ? `<span class="cm-co-sub">${esc(then)}</span>` : ''}
      </button>`;
    });
    if (!first) return { useGrid, optsHtml: cards.join('') };
    // a wall of ten cards is no choice: the four that matter now, the rest one press away
    const rest = cards.filter((c, i) => !first.has(x.opts[i][0]));
    return { useGrid, optsHtml: cards.filter((c, i) => first.has(x.opts[i][0])).join(''), moreHtml: `<details class="cm-more"><summary>Ещё ${rest.length} ${ruPl(rest.length, 'дело', 'дела', 'дел')} на выбор</summary><div class="cm-grid">${rest.join('')}</div></details>` };
  }

  // the season's works that matter to this hero now; null when there are few enough to show them all
  function seasonFirst(x, h) {
    if (x.k !== 'season' || x.opts.length < 7) return null;
    const has = k => x.opts.some(o => o[0] === k), low = h && h.wealth < 3;
    const order = [x.def, 'hostWork', low && 'hunt', has('pairRoof') ? 'pairRoof' : 'roof', 'peace', 'raid', 'canvass', 'court', 'field', 'build', 'trade', 'learn', 'guard', 'hunt', 'elder', 'help'];
    return new Set(order.filter(k => k && has(k)).filter((k, i, l) => l.indexOf(k) === i).slice(0, 4));
  }

  function heroEnergyWords(a) {
    if (!a || !Number.isFinite(a.energy)) return null;
    if (a.energy > 0.8) return { text: 'Полны сил', warn: false };
    if (a.energy > 0.55) return { text: 'Силы есть', warn: false };
    if (a.energy > 0.35) return { text: 'Устали', warn: true };
    return { text: 'Еле держитесь', warn: true };
  }

  function heroContextStripHtml(h, x) {
    if (!h) return '';
    const pills = [];
    const en = heroEnergyWords(h);
    if (en) pills.push(`<span class="cm-hstat${en.warn ? ' is-warn' : ''}"><b>Силы:</b> ${esc(en.text)}</span>`);
    const grain = typeof measW === 'function' ? measW(h.wealth) : `${Math.round(h.wealth || 0)} мер`;
    pills.push(`<span class="cm-hstat${(h.wealth || 0) < 3 ? ' is-warn' : ''}"><b>Запас:</b> ${esc(grain)} · ${esc(foodFor(h.wealth))}</span>`);
    if (S.hero && S.hero.logs >= 0.05) {
      pills.push(`<span class="cm-hstat"><b>Брёвна:</b> ${String(Math.round(S.hero.logs * 10) / 10).replace('.', ',')} воза</span>`);
    }
    const rw = typeof heroRoofWords === 'function' ? heroRoofWords() : null;
    if (rw) pills.push(`<span class="cm-hstat${rw.warn ? ' is-warn' : ''}"><b>Кров:</b> ${esc(rw.text)}</span>`);
    const task = S.hero && S.hero.task;
    if (x && x.k === 'case' && task && task.got >= 0.05) {
      const gotTxt = task.k === 'roof'
        ? `${String(Math.round(task.got * 10) / 10).replace('.', ',')} воза`
        : (typeof measW === 'function' ? measW(task.got) : `${Math.round(task.got)} мер`);
      pills.push(`<span class="cm-hstat is-gold"><b>Добыто за сезон:</b> ${esc(gotTxt)}</span>`);
    }
    return `<div class="cm-hero-bar">${pills.join('')}</div>`;
  }

  /* ----- 4. Styled Side Petition Card (both inside «Совет сезона» and floating #campAsks) ----- */
  function buildPetitionRowHtml(x, inCouncil) {
    const left = Math.max(1, Math.round(x.left || 1));
    const h = heroA();
    const who = x.who != null && S._a && S._a.get(x.who);
    const rel = who ? relationBadgeFor(h, who) : null;
    const port = who && typeof CAMP_HUD !== 'undefined' && CAMP_HUD.portraitSvg
      ? CAMP_HUD.portraitSvg(who, { tag: `${inCouncil ? 'cn' : 'sd'}_${x.id}` })
      : '';
    const dueTxt = x.council != null && x.council > S.tick ? 'до совета' : `ещё ${typeof dayWord === 'function' ? dayWord(left) : left + ' дн.'}`;
    const defLabel = (x.opts.find(o => o[0] === x.def) || [])[1] || '';
    const optsHtml = x.opts.map(([k, label, then], idx) => {
      const b = extractCostBadge(then);
      return `<button type="button" class="ca-opt${k === x.def ? ' is-def' : ''}" data-ask-opt="${x.id}:${k}" title="${esc(then || label)}">
        <span>${esc(label)}</span>${b ? `<em class="ca-chip tone-${b.tone}">${esc(b.text)}</em>` : ''}
      </button>`;
    }).join('');

    // «Меньше остановок»: a scene that waits is an invitation, not a row of buttons: it is read before it is answered
    if (x.k === 'scene') {
      const say = (String(x.about || '').match(/^.*?[.!?…](?= |$)/) || [x.about])[0] || (x.why || [])[0]; // what it is about, in plain words
      return `<div class="ca-row ${inCouncil ? 'cm-pet-card' : 'cm-aside-letter'} ca-scene" data-ask-row="${x.id}">
        <div class="ca-letter-top">
          ${port ? `<button type="button" class="ca-mini-port" data-person="${who.id}" title="${esc(who.name)}">${port}</button>` : `<span class="ca-mini-ico">${ASK_ICON.scene}</span>`}
          <div class="ca-letter-meta">
            <div class="ca-head"><b>${esc(x.title)}</b><span class="ca-left${left <= 5 ? ' is-urg' : ''}" title="Не решите — будет «${esc(defLabel)}»">${esc(dueTxt)}</span></div>
            ${who ? `<div class="ca-who-line"><span>${esc(who.name)}</span>${rel ? `<em class="ci-rel tone-${rel.tone}">${esc(rel.label)}</em>` : ''}</div>` : ''}
            ${say ? `<p class="ca-why">${esc(say)}</p>` : ''}
          </div>
        </div>
        <div class="ca-line is-main"><button type="button" class="ca-more" data-ask-open="${x.id}">Открыть и решить</button></div>
        ${inCouncil ? '' : '<p class="ca-hint">Откроете — время остановится и подождёт.</p>'}
      </div>`;
    }

    if (!inCouncil) {
      // Compact Style V parchment letter in floating #campAsks — show price chips & context directly (no hover-only info!)
      const extraWhy = (x.why || []).filter((w, i) => i && w && !/^ваш запас — /.test(w)).slice(0, 2); // his grain stands at the head of the council, as it is today
      const firstThen = x.opts && x.opts[0] && x.opts[0][2] ? String(x.opts[0][2]) : '';
      return `<div class="ca-row cm-aside-letter" data-ask-row="${x.id}">
        <div class="ca-letter-top">
          ${port ? `<button type="button" class="ca-mini-port" data-person="${who.id}" title="${esc(who.name)}">${port}</button>` : `<span class="ca-mini-ico">${ASK_ICON[x.k] || '◆'}</span>`}
          <div class="ca-letter-meta">
            <div class="ca-head"><b>${esc(x.title)}</b><span class="ca-left${left <= 2 && x.council == null ? ' is-urg' : ''}" title="Не решите — будет «${esc(defLabel)}»">${esc(dueTxt)}</span></div>
            ${who ? `<div class="ca-who-line"><span>${esc(who.name)}</span>${rel ? `<em class="ci-rel tone-${rel.tone}">${esc(rel.label)}</em>` : ''}</div>` : ''}
            ${x.why && x.why[0] ? `<p class="ca-why">${esc(x.why[0])}</p>` : ''}
            ${extraWhy.length ? `<div class="ca-subwhy">${extraWhy.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
          </div>
        </div>
        <div class="ca-opts">${optsHtml}<button type="button" class="ca-more" data-ask-open="${x.id}">Подробнее</button></div>
        ${firstThen ? `<p class="ca-hint">«${esc(x.opts[0][1])}»: ${esc(firstThen)}</p>` : ''}
      </div>`;
    }

    // Rich illustrated petition card inside the Seasonal Council scroll
    const whyMain = x.why && x.why[0] ? x.why[0] : '';
    const whyTags = (x.why || []).filter((w, i) => i && !/^ваш запас — /.test(w)).slice(0, 2);
    return `<div class="ca-row cm-pet-card" data-ask-row="${x.id}">
      <div class="cm-pet-body">
        ${port
          ? `<button type="button" class="cm-pet-port" data-person="${who.id}" title="Открыть карточку ${esc(who.name)}">${port}</button>`
          : `<div class="cm-pet-badge">${ASK_ICON[x.k] || '◆'}</div>`}
        <div class="cm-pet-info">
          <div class="ca-head">
            <b>${esc(x.title)}</b>
            <span class="ca-left" title="Не решите — будет «${esc(defLabel)}»">${esc(dueTxt)}</span>
          </div>
          ${who ? `<div class="cm-pet-who">
            <button type="button" class="cm-pet-name" data-person="${who.id}">${esc(who.name)}</button>
            <span class="cm-pet-role">${esc(personRoleLine(who))}</span>
            ${rel ? `<span class="ci-rel tone-${rel.tone}">${esc(rel.label)}</span>` : ''}
            <button type="button" class="cm-peek-btn" data-cm-peek="${who.id}" title="Показать ${esc(who.name)} на карте">На карте</button>
          </div>` : ''}
          ${whyMain ? `<p class="cm-pet-quote">«${esc(whyMain)}»</p>` : ''}
          ${whyTags.length ? `<div class="cm-pet-tags">${whyTags.map(t => `<span class="cm-wtag tone-${motiveTone(t)}">${esc(t)}</span>`).join('')}</div>` : ''}
          <div class="ca-opts">${optsHtml}<button type="button" class="ca-more" data-ask-open="${x.id}">Подробнее</button></div>
        </div>
      </div>
    </div>`;
  }

  if (_origSideRow) {
    sideRowHtml = function (x) {
      if (!inCleanCampaign() || !x) return _origSideRow(x);
      return buildPetitionRowHtml(x, false);
    };
  }

  /* ----- 5. Override choiceCard (02-dialogue-mill.jpg + Illustrated Non-Person Choice) ----- */
  if (_origChoice) {
    choiceCard = function (x) {
      if (!inCleanCampaign() || !x) return _origChoice(x);

      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      CHOICE.shown.add(x.id); CHOICE.open = x.id;
      const box = $('focus'); box.style.setProperty('--c', C.slate);
      const isPlace = x.k === 'place';
      const isScene = x.k === 'scene';
      box.classList.toggle('dock-side', isPlace);
      box.classList.toggle('cm-wide', !isPlace);
      if (isPlace && typeof placeLook === 'function') placeLook(x);
      if (isScene && typeof sceneOnCardOpen === 'function') sceneOnCardOpen(x);

      const h = heroA();
      const scObj = isScene && typeof sceneForAsk === 'function' ? sceneForAsk(x) : null;
      const scPlaceBar = scObj && typeof scenePlaceBarHtml === 'function' ? scenePlaceBarHtml(x, scObj) : '';
      const scCastStrip = scObj && typeof sceneCastStripHtml === 'function' ? sceneCastStripHtml(x, scObj) : '';
      const who = x.who != null && S._a && S._a.get(x.who);
      const days = Number.isFinite(x.left) ? Math.max(1, Math.round(x.left)) : 3;
      const def = ((x.opts.find(o => o[0] === x.def) || [])[1] || '').replace(/^«([^«»]*)»$/, '$1'); // the card quotes it itself
      const whyList = (x.why || []).filter(Boolean);

      // review 8: one card for every question about people (a contract keeps its «отдаёте / получаете» table)
      if (typeof sceneModalHtml === 'function' && (isScene || !(isPlace || ['season', 'lodge', 'ryadIn', 'pledge'].includes(x.k)))) {
        const d = typeof dayWord === 'function' ? dayWord(days) : days + ' дн.';
        box.innerHTML = sceneModalHtml(x, h, p => relationBadgeFor(h, p), { corners: corners(), title: dropcapTitle(x.title), role: personRoleLine, have: h && !(typeof hungryMe === 'function' && hungryMe()) ? `${measW(h.wealth)} зерна, ${foodFor(h.wealth)}` : '',
          foot: x.urgent && days <= 1 ? `Решить нужно сейчас. Иначе на рассвете будет так: «${esc(def)}».` : `Время стоит, пока окно открыто. Отложите — на ответ будет ${esc(d)}, потом решится само: «${esc(def)}».` });
        box.hidden = false; box.scrollTop = 0;
        const close = () => { box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null; if (typeof heroGuideRender === 'function') heroGuideRender(true); };
        $('go').onclick = close;
        box.querySelector('[data-cm-close]')?.addEventListener('click', close);
        return;
      }

      // A) Two-Portrait Illustrated Dialogue: docs/assets/concept-v2/02-dialogue-mill.jpg
      if (who && who.id !== h?.id && !isPlace) {
        const rel = relationBadgeFor(h, who);
        const heroPort = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(h, { tag: 'dlgH' }) : '';
        const whoPort = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(who, { tag: 'dlgW', mood: rel.mood }) : '';
        const speech = whyList[0] || '';
        const tags = [...whyList.slice(1)];
        if (rel.note && !tags.some(t => t.toLowerCase().includes(rel.note.slice(0, 14).toLowerCase()))) {
          tags.unshift(rel.note);
        }
        const exch = extractExchangeTerms(x);

        const optsHtml = x.opts.map(([k, label, then], idx) => {
          const badge = extractCostBadge(then);
          const isMain = idx === 0;
          return `<button type="button" class="cm-opt-row${isMain ? ' primary' : ''}${k === x.def ? ' is-def' : ''}" data-ask-opt="${x.id}:${k}">
            <div class="cm-opt-top"><b>${esc(label)}</b>${badge ? `<span class="cm-cost tone-${badge.tone}">${esc(badge.text)}</span>` : ''}</div>
            ${then ? `<span class="cm-opt-sub">${esc(then)}</span>` : ''}
          </button>`;
        }).join('');

        const exchHtml = exch ? `<div class="cm-exch">
          <span class="cm-kicker">Суть уговора</span>
          <div class="cm-exch-grid">
            <div class="cm-exch-col"><em>Вы отдаёте</em><ul>${exch.give.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
            <div class="cm-exch-arr" aria-hidden="true">⇄</div>
            <div class="cm-exch-col"><em>Вы получаете</em><ul>${exch.get.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
          </div>
        </div>` : '';

        const motiveHeading = rel.tone === 'bad'
          ? `Почему ${esc(who.name)} сомневается`
          : `Что важно учесть`;

        box.innerHTML = `<div class="cm-modal cm-dialogue cm-ornate${isScene ? ' cm-is-scene' : ''}">
          ${corners()}
          <button type="button" class="cm-x" id="go" aria-label="Отложить разговор" title="Отложить разговор">×</button>
          <div class="cm-title-orn"><h3>${dropcapTitle(x.title)}</h3></div>
          ${scPlaceBar}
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
              <div class="cm-other-meta">
                <span class="ci-rel tone-${rel.tone}">${esc(rel.label)}</span>
                <button type="button" class="cm-peek-btn" data-cm-peek="${who.id}" title="Показать на карте">На карте</button>
              </div>
            </div>
          </div>
          ${scCastStrip}
          ${speech ? `<div class="cm-speech has-tail"><p>«${esc(speech.replace(/^[«"]|[»"]$/g, ''))}»</p></div>` : ''}
          ${tags.length ? `<div class="cm-why-tags"><span class="cm-kicker">${motiveHeading}</span><div>${tags.slice(0, 4).map(t => `<span class="cm-wtag tone-${motiveTone(t)}">${esc(t)}</span>`).join('')}</div></div>` : ''}
          ${exchHtml}
          <div class="cm-ans">
            <span class="cm-kicker">Ваш ответ</span>
            <div class="cm-opt-stack">${optsHtml}</div>
          </div>
          <div class="cm-foot">
            <span>${x.urgent && days <= 1 ? `Нужно решить сейчас; иначе на рассвете: «${esc(def)}».` : `Если не решите за ${esc(typeof dayWord === 'function' ? dayWord(days) : days + ' дн.')}, будет: «${esc(def)}».`}</span>
            <button type="button" class="cm-link" data-cm-close>Отложить разговор</button>
          </div>
        </div>`;
        box.hidden = false;
        const close = () => { box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null; if (typeof heroGuideRender === 'function') heroGuideRender(true); };
        $('go').onclick = close;
        box.querySelector('[data-cm-close]')?.addEventListener('click', close);
        return;
      }

      // B) Illustrated Place selection (КМ9.2, dock-side) or Season / Thematic Choice
      const keepHtml = x.k === 'season'
        ? `<label class="cm-keep"><input type="checkbox" id="askKeep"${CHOICE.keep ? ' checked' : ''}><span><b>Не спрашивать каждый сезон</b> — продолжать это дело, пока не случится беда или не кончится зерно</span></label>`
        : '';
      const { useGrid, optsHtml, moreHtml } = seasonChoiceOptionsHtml(x, isPlace);
      const sceneBanner = !isPlace && typeof CHRONICLE_ART !== 'undefined'
        ? `<div class="cm-scene-wrap cm-scene-compact">${CHRONICLE_ART.sceneForChoice(x, S)}<span class="cm-wax-seal" aria-hidden="true">${ASK_ICON[x.k] || '❖'}</span></div>`
        : '';

      const eyebrowTxt = x.k === 'season'
        ? `Дело на сезон · ${SIM.date(S.tick, S.climate)}`
        : isPlace ? 'Выбор места на карте'
        : isScene ? 'Сцена'
        : x.urgent ? 'Срочно · прямо сейчас'
        : 'Решать вам';
      const footDead = x.urgent && days <= 1
        ? `Нужно решить сейчас; иначе на рассвете: «${esc(def)}».`
        : `Через ${esc(typeof dayWord === 'function' ? dayWord(days) : days + ' дн.')} решится само: «${esc(def)}».`;

      box.innerHTML = `<div class="cm-modal${isPlace ? ' cm-place-pick' : ' cm-ornate'}${isScene ? ' cm-is-scene' : ''}${x.urgent ? ' cm-is-urgent' : ''}">
        ${isPlace ? '' : corners()}
        <button type="button" class="cm-x" id="go" aria-label="Подумать потом" title="Подумать потом">×</button>
        ${sceneBanner}
        <div class="cm-eyebrow${x.urgent ? ' is-urgent' : ''}">${esc(eyebrowTxt)}</div>
        <h3 class="cm-h3">${dropcapTitle(x.title)}</h3>
        ${!isPlace ? heroContextStripHtml(h, x) : ''}
        ${scPlaceBar}
        ${scCastStrip}
        ${whyList.length ? `<div class="cm-ctx">${whyList.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
        <div class="${useGrid ? 'cm-grid' : 'cm-opt-stack'}">${optsHtml}</div>${moreHtml || ''}
        ${keepHtml}
        <div class="cm-foot">
          <span>${footDead}</span>
          <button type="button" class="cm-link" data-cm-close>Подумать потом</button>
        </div>
      </div>`;
      box.hidden = false;
      const close = () => { box.hidden = true; box.classList.remove('cm-wide'); CHOICE.open = null; if (typeof heroGuideRender === 'function') heroGuideRender(true); };
      $('go').onclick = close;
      box.querySelector('[data-cm-close]')?.addEventListener('click', close);
    };
  }

  /* ----- 6. Override councilCard — Flagship Illustrated «Совет сезона» (СХ.3) ----- */
  if (_origCouncil) {
    councilCard = function (x) {
      if (!inCleanCampaign()) return _origCouncil(x);

      CHOICE.councilDone = S.tick;
      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      const rest = typeof sideAsks === 'function' ? sideAsks() : [];
      const h = heroA();
      const g = h && h.group != null && S._g.get(h.group);
      const box = $('focus');
      box.style.setProperty('--c', C.slate);
      box.classList.remove('dock-side');
      box.classList.add('cm-wide');

      if (x) { CHOICE.shown.add(x.id); CHOICE.open = x.id; }
      else CHOICE.open = null;

      const sIdx = typeof SIM.seasonOf === 'function' ? SIM.seasonOf(S.tick, S.climate) : Math.floor(((S.tick || 0) % 360) / 90);
      const yr = Math.floor((S.tick || 0) / 360);
      const heroPort = h && typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(h, { tag: 'cnh' }) : '';
      const sceneSvg = typeof CHRONICLE_ART !== 'undefined' ? CHRONICLE_ART.sceneForSeason(S) : '';
      const standing = h && typeof heroStanding === 'function' ? heroStanding(h) : '';

      let workSecHtml = '';
      if (x) {
        const whyList = (x.why || []).filter(Boolean).map(w => w.replace(/^ваш запас — [^;]+; /, '')); // his grain stands in the strip above
        const { useGrid, optsHtml, moreHtml } = seasonChoiceOptionsHtml(x, false);
        const keepHtml = x.k === 'season'
          ? `<label class="cm-keep"><input type="checkbox" id="askKeep"${CHOICE.keep ? ' checked' : ''}><span><b>Не спрашивать каждый сезон</b> — продолжать это дело, пока не случится беда или не кончится зерно</span></label>`
          : '';
        workSecHtml = `<div class="cm-sec cm-council-work">
          <span class="cm-kicker">${esc(x.title || 'Дело на сезон')}</span>
          ${whyList.length ? `<div class="cm-ctx">${whyList.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
          <div class="${useGrid ? 'cm-grid' : 'cm-opt-stack'}">${optsHtml}</div>${moreHtml || ''}
          ${keepHtml}
        </div>`;
      }

      const petitionsHtml = rest.length ? `<div class="cm-council">
        <span class="cm-kicker">Ждут вашего слова · ${rest.length}</span>
        <div class="cm-pet-list">${rest.map(r => buildPetitionRowHtml(r, true)).join('')}</div>
      </div>` : '';

      const footHint = x
        ? `Через ${typeof dayWord === 'function' ? dayWord(Math.max(1, Math.round(x.left || 3))) : 'несколько дней'} решится само: «${(x.opts.find(o => o[0] === x.def) || [])[1] || ''}».`
        : 'Не решите сейчас — просьбы останутся письмами сбоку до своего срока.';

      box.innerHTML = `<div class="cm-modal cm-council-scroll cm-ornate">
        ${corners()}
        <button type="button" class="cm-x" id="go" aria-label="Закрыть совет" title="Закрыть">×</button>
        <div class="cm-scene-wrap cm-scene-compact">
          ${sceneSvg}
          <span class="cm-wax-seal" aria-hidden="true">${SEASON_GLYPH[sIdx] || '❖'}</span>
        </div>
        <div class="cm-eyebrow">Совет сезона · ${esc(SEASON_NAMES[sIdx] || '')}, год ${yr}${g ? ` · «${esc(g.name)}»` : ''}</div>
        <h3 class="cm-h3">${dropcapTitle(x ? 'Совет нового сезона' : 'Что ждёт вашего слова')}</h3>
        ${h ? `<div class="cm-hero-strip">
          <div class="cm-dframe gold small">${heroPort}</div>
          <div class="cm-hs-info">
            <div class="cm-hs-top"><b>${esc(h.name)}</b><span>${esc(personRoleLine(h))}</span></div>
            <div class="cm-hs-res">${esc(heroResourcesMini(h))}</div>
            ${standing ? `<div class="cm-hs-stand">${standing}</div>` : ''}
          </div>
        </div>` : ''}
        ${workSecHtml}
        ${petitionsHtml}
        <div class="cm-foot">
          <span>${esc(footHint)}</span>
          ${(!x || rest.length) ? `<button type="button" class="cm-btn-primary cm-council-go" data-cm-council-go>${x ? 'Остальное — потом' : goWord()}</button>` : `<button type="button" class="cm-link" data-cm-council-go>Подумать потом</button>`}
        </div>
      </div>`;
      box.hidden = false;

      const closeResume = () => {
        box.hidden = true;
        box.classList.remove('cm-wide');
        CHOICE.open = null;
        if (typeof sideAsksRender === 'function') sideAsksRender(); // what was left for later stands aside at once
        resumeTime();
        if (typeof heroGuideRender === 'function') heroGuideRender(true);
      };
      const closePause = () => {
        box.hidden = true;
        box.classList.remove('cm-wide');
        CHOICE.open = null;
        if (typeof sideAsksRender === 'function') sideAsksRender();
        if (typeof heroGuideRender === 'function') heroGuideRender(true);
      };
      $('go').onclick = x ? closePause : closeResume;
      box.querySelector('[data-cm-council-go]')?.addEventListener('click', closeResume);
      if (typeof sideAsksRender === 'function') sideAsksRender();
    };
  }

  /* ----- 7. Override focus() — Event Vignette, Cause Chain & Participant Portraits (05-event-cause-map.jpg) ----- */
  function buildCauseStrip(root) {
    if (typeof collectCauses !== 'function') return [];
    const { events } = collectCauses(root);
    const ordered = [...events.values()].sort((a, b) => (a.t - b.t) || (a.id - b.id));
    if (ordered.length <= 1) return [];
    if (ordered.length <= 3) return ordered;
    return [ordered[0], ordered[ordered.length - 2], ordered[ordered.length - 1]];
  }

  function eventParticipantsHtml(e) {
    const ids = Array.isArray(e?.as) ? e.as.slice(0, 5) : [];
    const alive = ids.map(id => S._a && S._a.get(id)).filter(Boolean);
    if (!alive.length) return '';
    return `<div class="cm-sec">
      <span class="cm-kicker">Кого это задело</span>
      <div class="cm-part-row">${alive.map(p => {
        const port = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(p, { tag: 'evp_' + p.id }) : '';
        return `<button type="button" class="cm-part-chip" data-event-person="${p.id}" title="Показать ${esc(p.name)} на карте">
          <span class="cm-part-port">${port}</span>
          <span><b>${esc(p.name)}</b><small>${esc(yearsW(p.age))}</small></span>
        </button>`;
      }).join('')}</div>
    </div>`;
  }

  if (_origFocus) {
    focus = function (e, pause, causeRoot) {
      if (!inCleanCampaign() || !e) return _origFocus(e, pause, causeRoot);

      focusStart(pause);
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
          const short = ev.text.length > 54 ? ev.text.slice(0, 52) + '…' : ev.text;
          const sI = Math.floor(((ev.t || 0) % 360) / 90);
          return `${i > 0 ? '<span class="cm-arr">→</span>' : ''}<button type="button" class="cm-cnode${isCur ? ' cur' : ''}" data-ev="${ev.id}" title="${esc(ev.text)}">
            <b>${SEASON_GLYPH[sI] || ''} г. ${Math.floor((ev.t || 0) / 360)}</b><span>${esc(short)}</span>
          </button>`;
        }).join('')}</div>
      </div>` : '';

      const mapHtml = hasMap ? `<details id="causeMap" class="cause-map"${causeRoot ? ' open' : ''}>
        <summary>Полная карта причин</summary><div class="cause-viewport" role="region" aria-label="Карта причин" tabindex="0"></div>
        <p class="who cause-more" hidden>На карте ближайшие причины.</p></details>` : '';

      const partChips = eventParticipantsHtml(e);
      const peopleHtml = !partChips && typeof eventPeople === 'function' ? eventPeople(e) : '';

      box.innerHTML = `<div class="cm-modal cm-event cm-ornate">
        ${corners()}
        <button type="button" class="cm-x" id="cmEvX" aria-label="Закрыть">×</button>
        <div class="cm-scene-wrap">
          ${eventSceneSvg(e)}
          <span class="cm-wax-seal" aria-hidden="true">❖</span>
        </div>
        <div class="cm-ev-meta">${esc(typeof eventDate === 'function' ? eventDate(e) : '')}${gName ? ` · «${esc(gName)}»` : ''} · ${esc(ico.label || 'Событие')}</div>
        <h3 class="cm-h3 cm-ev-title">${dropcapTitle(e.text)}</h3>
        ${e.why ? `<p class="cm-ev-why">«${esc(e.why)}»</p>` : ''}
        ${stripHtml}
        ${partChips}
        ${peopleHtml}
        ${mapHtml}
        <div class="cm-ev-acts">
          ${e.x != null ? `<button type="button" class="cm-btn-sec" data-cm-ev-map="${e.x}:${e.y}">Показать на карте</button>` : ''}
          <button type="button" class="cm-btn-primary" id="go">${focusGoWord()}</button>
        </div>
      </div>`;
      box.hidden = false;

      const close = () => { box.classList.remove('cm-wide'); endFocus(); };
      $('go').onclick = close;
      $('cmEvX').onclick = close;
      box.querySelector('[data-cm-ev-map]')?.addEventListener('click', () => {
        if (V3 && V3.on && typeof fly3D === 'function') fly3D(e.x, e.y, false, 155);
        box.classList.remove('cm-wide'); closeFocus();
      });

      for (const button of box.querySelectorAll('[data-event-person]')) button.onclick = () => {
        const pid = +button.dataset.eventPerson;
        focusEv = null; choiceUnder(false); box.hidden = true; box.classList.remove('cm-wide');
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

  /* ----- 8. Override yearCard — Illustrated Book Spread «Страница года» ----- */
  if (_origYear) {
    yearCard = function (a, s0) {
      if (!inCleanCampaign() || !a || !s0) return _origYear(a, s0);

      const s1 = heroSnap(a);
      const t0 = s0.y * 360, t1 = s1.y * 360;
      const lines = (a.bio || []).filter(b => b[0] >= t0 && b[0] < t1).slice(-8);
      const diff = (v, suffix = '') => v > 0.05 ? `<i class="up">+${Math.round(v * 10) / 10}${suffix}</i>` : v < -0.05 ? `<i class="down">−${Math.round(Math.abs(v) * 10) / 10}${suffix}</i>` : '';
      const repWord = heroRepWord(s1.rep);

      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      const box = $('focus'); box.style.setProperty('--c', C.slate);
      box.classList.remove('dock-side');
      box.classList.add('cm-wide');

      const port = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(a, { tag: 'yr' }) : '';
      const g = a.group != null && S._g.get(a.group);
      const ageInfo = typeof SIM.ageView === 'function' ? SIM.ageView(S) : null;
      const sceneSvg = typeof CHRONICLE_ART !== 'undefined' ? CHRONICLE_ART.sceneForSeason(S) : '';

      // Notable village events known to the hero during this year
      const vEvs = g ? (S.events || []).filter(ev => ev.t >= t0 && ev.t < t1 && Array.isArray(ev.gs) && ev.gs.includes(g.id) && (typeof visibleEvent !== 'function' || visibleEvent(ev.id))).slice(-4) : [];
      const steps = typeof heroPath === 'function' ? heroPath(a, g) : [];
      const next = steps.find(x => !x.done);
      const P = typeof SIM.heroPower === 'function' ? SIM.heroPower(S) : null;
      const compassTxt = next
        ? `<b>Дальше — ${esc(next.title.toLowerCase())}.</b> ${esc(next.now)}`
        : P && P.L
          ? `<b>Дорога к власти:</b> за вас ${P.n} из ${P.of} в деревне (нужно ${Math.floor(P.need * P.of) + 1}).`
          : '<b>Дальше — ваша воля.</b>';

      const bioTimelineHtml = lines.length
        ? `<ul class="cm-yr-timeline">${lines.map(b => {
            const sI = Math.floor(((b[0] || 0) % 360) / 90);
            return `<li><span class="cm-yr-s" title="${SEASON_NAMES[sI] || ''}">${SEASON_GLYPH[sI] || '•'}</span><span>${esc(b[2])}</span></li>`;
          }).join('')}</ul>`
        : '<p class="cm-quiet">Тихий год: работа, жатва и зима без потрясений.</p>';

      const vPulseHtml = vEvs.length ? `<div class="cm-sec">
        <span class="cm-kicker">Вести «${esc(g.name)}» за год</span>
        <div class="cm-vpulse">${vEvs.map(ev => `<button type="button" class="cm-vp-item" data-ev="${ev.id}">
          <i>${SEASON_GLYPH[Math.floor(((ev.t || 0) % 360) / 90)] || '•'}</i><span>${esc(ev.text)}</span>
        </button>`).join('')}</div>
      </div>` : '';

      box.innerHTML = `<div class="cm-modal cm-year cm-ornate">
        ${corners()}
        <button type="button" class="cm-x" id="cmYrX" aria-label="Закрыть">×</button>
        <div class="cm-scene-wrap cm-scene-compact">
          ${sceneSvg}
          <span class="cm-wax-seal" aria-hidden="true">${s0.y}</span>
        </div>
        <div class="cm-yr-head">
          <div class="cm-dframe gold small">${port}</div>
          <div>
            <div class="cm-eyebrow">Страница года ${s0.y}${ageInfo && ageInfo.name ? ` · ${esc(ageInfo.name)}` : ''}</div>
            <h3 class="cm-h3 cm-yr-title">${dropcapTitle(`${a.name}${g ? ` из «${g.name}»` : ''}`)}</h3>
            <span class="cm-yr-sub">${esc(personRoleLine(a))}</span>
          </div>
        </div>
        <div class="cm-stats-row">
          <div class="cm-stat"><span>Запас</span><b>${esc(measW(s1.w))}</b>${diff(s1.w - s0.w)}</div>
          <div class="cm-stat"><span>Слава</span><b>${esc(repWord.replace(/^о вас /, ''))}</b></div>
          <div class="cm-stat"><span>Друзья</span><b>${s1.f}</b>${diff(s1.f - s0.f)}</div>
          <div class="cm-stat"><span>Враги</span><b>${s1.e}</b>${s1.e !== s0.e ? `<i class="${s1.e > s0.e ? 'down' : 'up'}">${s1.e > s0.e ? '+' : '−'}${Math.abs(s1.e - s0.e)}</i>` : ''}</div>
        </div>
        <div class="cm-sec">
          <span class="cm-kicker">Что принёс год</span>
          ${bioTimelineHtml}
        </div>
        ${vPulseHtml}
        <div class="cm-compass">${compassTxt}</div>
        <div class="cm-ev-acts">
          <button type="button" class="cm-btn-primary" id="go">${goWord()}</button>
          <button type="button" class="cm-btn-sec" id="ff">До следующей вести »</button>
        </div>
      </div>`;
      box.hidden = false;
      const resume = () => { box.hidden = true; box.classList.remove('cm-wide'); resumeTime(); };
      $('go').onclick = resume;
      $('cmYrX').onclick = resume;
      $('ff').onclick = () => { box.hidden = true; box.classList.remove('cm-wide'); fastForward(); };
    };
  }

  /* ----- 9. Override heroDeath — Dynasty Succession Screen (06-dynasty-succession.jpg) ----- */
  if (_origDeath) {
    heroDeath = function () {
      if (!inCampaignOrDead()) return _origDeath();
      const H = S.hero, p0 = SIM.personOf(S, H.id);
      if (!p0) return _origDeath();
      // a dead hero is kept as a shade or a legend: born and died, no age (разбор 6: «Убит · 0 лет» at 28)
      const p = p0.age == null && p0.born != null ? { ...p0, age: ((p0.died ?? H.dead ?? S.tick) - p0.born) / 360 } : p0;

      HERO_UI.deathSeen = H.since; HERO_UI.deathOpen = H.since;
      playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
      const ep = SIM.epitaph ? (SIM.epitaph(S, p) || SIM.epitaph(S, H.id)) : null;
      const epTxt = ep ? (ep.text || ep) : '';
      const heirs = S.agents.filter(o => o.mother === H.id || o.father === H.id || (o.parents && o.parents.includes(H.id)));
      const small = typeof heroSmall === 'function' ? heroSmall(H.id) : [];

      const box = $('focus'); box.style.setProperty('--c', C.ink);
      document.body.classList.add('camp-setup');
      box.classList.remove('dock-side');
      box.classList.add('cm-wide');

      const bornYr = Math.max(0, Math.floor(((H.dead || S.tick) - (p.age || 40) * 360) / 360));
      const diedYr = Math.floor((H.dead || S.tick) / 360);
      const deadPort = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg({ ...p, age: Math.max(p.age || 58, 18) }, { tag: 'dead' }) : '';
      const g0 = p.group != null && S._g.get(p.group);
      // разбор 5: the screen says what the life ended with — a woman of thirty dead of the plague is not «her age lived out»
      const fw = (m, w) => p.sex === 'f' ? w : m, why0 = H.will && H.will.id === H.id ? H.will.why : null;
      const DIED_AS = { sick: fw('Умер от болезни', 'Умерла от болезни'), death: fw('Умер от старости', 'Умерла от старости'), burnout: fw('Умер от истощения и голода', 'Умерла от истощения и голода'),
        war: fw('Погиб в бою', 'Погибла в бою'), plague: fw('Умер от мора', 'Умерла от мора'), drown: fw('Утонул при переправе', 'Утонула при переправе'),
        lostAtSea: fw('Ушёл в море и не вернулся', 'Ушла в море и не вернулась'), killed: fw('Убит', 'Убита'), beast: fw('Погиб на охоте', 'Погибла на охоте') };
      const deathWhy = why0 && DIED_AS[why0] ? `${DIED_AS[why0]} · ${yearsW(Math.floor(p.age || 0))}` : '';

      // ИВ7: not the last three lines of the life, but what ties it to each child: who decided the child's lot, the deed
      // of the parent that goes on, what the heir starts with — real records, each with its event (SIM.lineView)
      const LV = typeof SIM.lineView === 'function' ? SIM.lineView(S) : null;
      const lineOf = c => LV && LV.heirs.find(x => c.id != null ? x.id === c.id : x.small && x.t === c.t && x.sex === c.sex);
      const lineHtml = x => {
        if (!x) return '';
        const rows = [['Кто решил судьбу', x.fate], [`Дело ${p.sex === 'f' ? 'матери' : 'отца'}`, x.deed], ['Начинает с', x.start]].filter(r => r[1]);
        return rows.length ? `<ul class="cm-hline">${rows.map(([l, f]) => `<li${f.tone ? ` class="is-${f.tone}"` : ''}><b>${l}:</b> ${esc(f.text)}${typeof evLink === 'function' ? evLink(f.ev) : ''}</li>`).join('')}</ul>` : '';
      };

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
        return `<div class="cm-heir-card${idx === 0 ? ' primary' : ''}">
          ${idx === 0 ? '<span class="cm-heir-crown" title="Старший наследник">♛</span>' : ''}
          <div class="cm-dframe ${idx === 0 ? 'gold' : 'plain'}">${port}</div>
          <b class="cm-hname">${esc(c.name)} · ${esc(yearsW(c.age))}</b>
          <span class="cm-hrole">${c.sex === 'f' ? 'Дочь' : 'Сын'}${g ? ` · «${esc(g.name)}»` : ''}</span>
          ${tags.length ? `<div class="cm-htags">${tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          <ul class="cm-hlist">
            <li>Запас: ${esc(measW(c.wealth))}${c.house ? ' · свой дом' : ''}</li>
            <li>Семья: ${c.spouse ? `${sexW(c, 'женат', 'замужем')}${kids ? `, детей: ${kids}` : ''}` : sexW(c, 'не женат', 'не замужем')}</li>
          </ul>
          ${lineHtml(lineOf(c))}
          <button type="button" class="cm-hcta" data-hero-heir="${c.id}">Продолжить жизнь за ${esc(c.name)}</button>
        </div>`;
      };

      const smallHtml = small.length ? `<div class="cm-sec">
        <span class="cm-kicker">${heirs.length ? 'Или ждать взросления малых' : 'Остались малые дети'}</span>
        <div class="cm-small-heirs">${small.map(k => `<div class="cm-opt-row cm-small-row">
          <div class="cm-opt-top"><b>${k.sex === 'f' ? 'Дочь' : 'Сын'}${k.name ? ` ${esc(k.name)}` : ''}, ${S.tick - k.t < 360 ? 'младенец' : esc(yearsW((S.tick - k.t) / 360))}</b></div>
          <span class="cm-opt-sub">${esc(typeof smallFuture === 'function' ? smallFuture(k, (lineOf(k) || {}).fate) : '')}</span>
          ${lineHtml(lineOf(k))}
          <button type="button" class="cm-btn-sec" data-hero-wait="${k.t}:${k.sex}">Ждать, пока ${k.sex === 'f' ? 'она' : 'он'} вырастет</button>
        </div>`).join('')}</div>
      </div>` : '';

      const treeHtml = typeof FAMILY_TREE !== 'undefined'
        ? FAMILY_TREE.renderHtml(H.id, { deadRoot: true, compact: true, hideIfEmpty: true })
        : '';

      box.innerHTML = `<div class="cm-modal cm-dynasty cm-ornate">
        ${corners()}
        <div class="cm-laurel-wrap">
          ${typeof CHRONICLE_ART !== 'undefined' ? CHRONICLE_ART.laurelWreathSvg() : ''}
          <div class="cm-dead-port">${deadPort}</div>
        </div>
        <h3 class="cm-dyn-title">Путь ${esc(typeof SIM.nameCase === 'function' ? SIM.nameCase(p, 'genitive') : p.name)} завершён</h3>
        <p class="cm-dyn-sub">г. ${bornYr} – г. ${diedYr}${p.role === 'leader' ? ' · Глава общины' : ''}${g0 ? ` · «${esc(g0.name)}»` : ''}</p>
        ${deathWhy ? `<p class="cm-dyn-why">${esc(deathWhy)}</p>` : ''}
        ${epTxt ? `<p class="cm-epitaph">«${esc(epTxt)}»</p>` : ''}
        ${duskFireHtml(H)}
        ${H.waitHeir && HERO_UI.heirLost === H.since ? '<p class="cm-warn-line">Наследник не дожил до взрослых лет.</p>' : ''}
        ${heirs.length ? `<div class="cm-sec"><span class="cm-kicker">Кто продолжит род</span><div class="cm-heirs-grid">${heirs.slice(0, 4).map(heirCard).join('')}</div></div>` : ''}
        ${smallHtml}
        ${treeHtml ? `<details class="ft-details"><summary>Древо рода ${esc(p.name)}</summary>${treeHtml}</details>` : ''}
        ${!heirs.length && !small.length ? `<div class="cm-sec"><p class="cm-quiet">Род прервался. Мир продолжает жить без вас.</p><div class="cm-ev-acts"><button type="button" class="cm-btn-primary" data-camp="title">На титульный экран</button><button type="button" class="cm-btn-sec" data-hero-end>Наблюдать за островом</button></div></div>` : ''}
        ${heirs.length || small.length ? `<div class="cm-sec cm-end-choice"><span class="cm-kicker">Или закончить</span><p class="cm-quiet">Сага может кончиться здесь: мир будет жить дальше без вас. Оба пути честные.</p><button type="button" class="cm-btn-sec" data-hero-end="stop">Закончить сагу</button></div>` : ''}
        <div class="cm-dyn-foot">
          <button type="button" class="cm-link" data-export-chronicle="${H.id}">Сохранить летопись рода</button>
        </div>
      </div>`;
      box.hidden = false;
    };
  }

  // the lab (tools/line-check.mjs --page): a parent hero, his family card, an old age, the screen of the heir
  window.__labLine = {
    parent() {
      const small = a => (S.kids || []).some(k => k.mo === a.id || k.fa === a.id);
      const c = S.agents.filter(a => a.group && a.age >= 25 && a.age < 60 && small(a) && S.agents.some(o => o.mother === a.id || o.father === a.id)).sort((x, y) => y.age - x.age)[0]
        || S.agents.filter(a => a.group && a.age >= 25 && a.age < 60 && small(a)).sort((x, y) => y.age - x.age)[0];
      return c ? c.id : null;
    },
    ahead() { if (typeof heroRender === 'function') heroRender(true); const el = document.querySelector('#heroPane .hero-ahead'); return el ? el.innerText : null; },
    old() { const a = heroA(); if (!a) return null; a.age = 104; a.energy = 0.02; a.health = 0.02; return a.id; },
    again() { if (S.hero && S.hero.dead) { HERO_UI.deathOpen = S.hero.since; $('focus').hidden = true; } }, // the unfinished choice, as on the next load
    screen() {
      const d = $('focus') && !$('focus').hidden && $('focus').querySelector('.cm-dynasty'); if (!d) return null;
      return { lines: [...d.querySelectorAll('.cm-hline li')].map(x => x.innerText), links: d.querySelectorAll('.cm-hline .evlink').length, ribbon: !!d.querySelector('.cm-ribbon'),
        end: !!d.querySelector('[data-hero-end="stop"]'), heirs: d.querySelectorAll('[data-hero-heir],[data-hero-wait]').length, view: typeof SIM.lineView === 'function' ? SIM.lineView(S) : null };
    }
  };

  /* ----- 10. Global delegated handlers for map-peek & chronicle export ----- */
  document.addEventListener('click', ev => {
    const peek = ev.target.closest && ev.target.closest('[data-cm-peek]');
    if (peek && S) {
      ev.preventDefault();
      ev.stopPropagation();
      const pid = +peek.dataset.cmPeek;
      const p = S._a && S._a.get(pid);
      if (p) {
        const p3 = typeof V3 !== 'undefined' && V3.on && V3.actors && V3.actors.get(pid);
        const px = p3 ? p3.x : p.x, py = p3 ? p3.z : p.y;
        if (typeof V3 !== 'undefined' && V3.on && typeof fly3D === 'function') fly3D(px, py, false, 145);
        else if (typeof vt !== 'undefined') vt = { x: px, y: py, z: 2.6 };
      }
      return;
    }
    const exp = ev.target.closest && ev.target.closest('[data-export-chronicle]');
    if (exp && typeof FAMILY_TREE !== 'undefined') {
      ev.preventDefault();
      FAMILY_TREE.exportChronicle(+exp.dataset.exportChronicle);
      return;
    }
  });

  return { eventSceneSvg, dropcapTitle, buildPetitionRowHtml };
})();
