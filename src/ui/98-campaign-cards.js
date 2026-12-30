/* ---------- И4.2 (Шаг 2): Карточки Жителя и Постройки в Стиле В (concept-v2/03 & 04) ---------- */
// Replaces the dense observer table inside #card with parchment Style V inspector cards ONLY while
// the player is in clean campaign mode (heroOn() && !body.full-ui).
// Observer mode («Атлас Эпох») and src/engine/ remain 100% untouched.

const CAMP_CARDS = (() => {
  const _origCard = typeof card === 'function' ? card : null;
  const _origHouse = typeof renderHouseCard === 'function' ? renderHouseCard : null;
  const _origThing = typeof renderThingCard === 'function' ? renderThingCard : null;
  // ui() draws the card twice a second: the same card is not drawn again, or the button goes from under the finger
  // and an open list closes by itself
  const drawn = { html: '', root: null };
  function put(el, html) {
    if (drawn.root && drawn.root === el.firstElementChild && drawn.html === html) return;
    el.innerHTML = html; drawn.html = html; drawn.root = el.firstElementChild;
  }

  const STATE = { personId: null, tab: 'who' };

  function useCampaignCard() {
    return typeof heroOn === 'function' && heroOn() && !document.body.classList.contains('full-ui');
  }

  function ageWords(n) {
    return typeof yearsW === 'function' ? yearsW(n) : `${Math.floor(n)} л.`;
  }

  function nameInstr(a) {
    if (!a) return '';
    if (typeof SIM !== 'undefined' && typeof SIM.nameCase === 'function') {
      try { return SIM.nameCase(a, 'instrumental'); } catch (e) {}
    }
    return a.name;
  }

  /* ----- 1. Clean contour SVG icons ----- */
  const ICO = {
    work: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3-3a6 6 0 0 1-7.8 7.8l-6.3 6.3a2 2 0 1 1-2.8-2.8l6.3-6.3a6 6 0 0 1 7.8-7.8z"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7M5 10v10h14V10"/></svg>',
    kin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9.5" r="2.2"/><path d="M16 14.2c2.5.4 4.5 2.5 4.5 5.3"/></svg>',
    bond: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    clash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4.5L19.5 9.5M4.5 19.5L17 7M9.5 4.5L4.5 9.5M19.5 19.5L7 7"/></svg>',
    need: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9-4.3-4.1 5.9-.9z"/></svg>',
    rumor: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.1A10.7 10.7 0 0 1 12 5c6 0 9.5 7 9.5 7a16.8 16.8 0 0 1-3.3 4.2M6.5 6.5A16.5 16.5 0 0 0 2.5 12s3.5 7 9.5 7a9.7 9.7 0 0 0 4.6-1.1"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3L2.5 20h19L12 3zM12 9v5M12 17h.01"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  };

  /* ----- 2. Watercolor-ink SVG vignettes for buildings & places (04-building-inspector.jpg) ----- */
  function placeVignetteSvg(kind, sub) {
    const k = kind || 'house';
    const sky = k === 'old' ? '#dce5e4' : k === 'field' ? '#efe6c6' : '#e4eadf';
    const ground = k === 'field' ? '#dec67c' : k === 'old' ? '#c9c6b4' : '#cfd3b2';

    let art = '';
    if (k === 'mill') {
      art = `
        <path d="M0 78 Q70 70 135 80 T260 76 L260 104 L0 104 Z" fill="#89b0be" opacity="0.72"/>
        <path d="M18 86 Q60 80 112 89 T240 86" fill="none" stroke="#f7f2e4" stroke-width="2" opacity="0.75"/>
        <rect x="66" y="42" width="76" height="40" fill="#a88154" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M66 52 H142 M66 62 H142 M66 72 H142" stroke="#6f4f2f" stroke-width="1" opacity="0.6"/>
        <path d="M58 44 L104 18 L150 44 Z" fill="#84643f" stroke="#2c241b" stroke-width="1.7"/>
        <path d="M74 36 L104 20 L134 36" fill="none" stroke="#c8a875" stroke-width="1" opacity="0.6"/>
        <rect x="86" y="54" width="14" height="14" fill="#ecd59a" stroke="#2c241b" stroke-width="1.3"/>
        <circle cx="152" cy="68" r="21" fill="none" stroke="#5b3e22" stroke-width="4"/>
        <circle cx="152" cy="68" r="14" fill="none" stroke="#7d5833" stroke-width="2"/>
        <path d="M152 47 V89 M131 68 H173 M137 53 L167 83 M167 53 L137 83" stroke="#5b3e22" stroke-width="2"/>
        <circle cx="152" cy="68" r="4" fill="#c79b4b" stroke="#2c241b" stroke-width="1.3"/>
        <path d="M134 86 Q152 80 172 86" fill="none" stroke="#faf5e8" stroke-width="2.6"/>`;
    } else if (k === 'granary') {
      art = `
        <path d="M0 82 Q130 75 260 83 L260 104 L0 104 Z" fill="${ground}"/>
        <rect x="82" y="74" width="7" height="12" fill="#6b4e30" stroke="#2c241b" stroke-width="1.2"/>
        <rect x="170" y="74" width="7" height="12" fill="#6b4e30" stroke="#2c241b" stroke-width="1.2"/>
        <rect x="74" y="42" width="112" height="34" fill="#b08856" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M74 51 H186 M74 60 H186 M74 68 H186" stroke="#6f4f2f" stroke-width="1" opacity="0.55"/>
        <path d="M64 44 L130 14 L196 44 Z" fill="#d8b56c" stroke="#2c241b" stroke-width="1.7"/>
        <rect x="118" y="50" width="24" height="26" fill="#6c4d2d" stroke="#2c241b" stroke-width="1.4"/>
        <ellipse cx="98" cy="79" rx="9" ry="7" fill="#dfd0aa" stroke="#2c241b" stroke-width="1.3"/>
        <ellipse cx="110" cy="81" rx="8" ry="6" fill="#d2c095" stroke="#2c241b" stroke-width="1.3"/>`;
    } else if (k === 'well') {
      art = `
        <path d="M0 80 Q130 74 260 80 L260 104 L0 104 Z" fill="${ground}"/>
        <path d="M100 58 H160 V82 C160 86 100 86 100 82 Z" fill="#a29f96" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M100 66 H160 M100 74 H160 M118 58 V84 M140 58 V84" stroke="#5b574f" stroke-width="1" opacity="0.65"/>
        <rect x="104" y="34" width="5" height="24" fill="#6e4f2f" stroke="#2c241b" stroke-width="1.3"/>
        <rect x="151" y="34" width="5" height="24" fill="#6e4f2f" stroke="#2c241b" stroke-width="1.3"/>
        <path d="M92 38 L130 16 L168 38 Z" fill="#8b6942" stroke="#2c241b" stroke-width="1.6"/>
        <line x1="109" y1="45" x2="151" y2="45" stroke="#4d351e" stroke-width="2.2"/>
        <line x1="130" y1="45" x2="130" y2="57" stroke="#4d351e" stroke-width="1.3"/>
        <rect x="124" y="54" width="12" height="9" fill="#9c7344" stroke="#2c241b" stroke-width="1.2"/>`;
    } else if (k === 'smithy' || k === 'kiln' || k === 'bloomery') {
      art = `
        <path d="M0 82 Q130 75 260 82 L260 104 L0 104 Z" fill="#c6bda5"/>
        <path d="M158 28 Q166 16 178 14 Q172 22 182 26" fill="none" stroke="#9e9689" stroke-width="2.5" opacity="0.65"/>
        <rect x="148" y="26" width="18" height="24" fill="#8c867c" stroke="#2c241b" stroke-width="1.4"/>
        <rect x="76" y="44" width="94" height="38" fill="#8d6a45" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M68 46 L123 22 L178 46 Z" fill="#6b5136" stroke="#2c241b" stroke-width="1.7"/>
        <path d="M96 82 V60 Q112 52 128 60 V82 Z" fill="#46281c" stroke="#2c241b" stroke-width="1.4"/>
        <ellipse cx="112" cy="76" rx="11" ry="6" fill="#e58c3a" opacity="0.85"/>
        <path d="M174 78 H194 L190 71 H178 Z" fill="#52565c" stroke="#2c241b" stroke-width="1.3"/>`;
    } else if (k === 'shrine' || k === 'temple' || k === 'thing') {
      art = `
        <path d="M0 82 Q130 74 260 82 L260 104 L0 104 Z" fill="${ground}"/>
        <path d="M84 82 L94 34 L130 14 L166 34 L176 82 Z" fill="#9a7d58" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M74 44 L130 14 L186 44 Z" fill="#7c5d3a" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M130 6 V16 M124 10 H136" stroke="#b68332" stroke-width="2" stroke-linecap="round"/>
        <rect x="120" y="54" width="20" height="28" rx="9" fill="#4f3923" stroke="#2c241b" stroke-width="1.4"/>
        <circle cx="130" cy="69" r="4" fill="#f0c365"/>`;
    } else if (k === 'field') {
      art = `
        <path d="M0 64 Q130 56 260 64 L260 104 L0 104 Z" fill="#dfc275"/>
        <path d="M14 74 Q130 68 246 74 M8 84 Q130 78 252 84 M16 94 Q130 89 244 94" fill="none" stroke="#b28c3e" stroke-width="1.8" opacity="0.7"/>
        <path d="M40 62 V74 M72 60 V72 M104 59 V71 M136 59 V71 M168 60 V72 M200 62 V74 M32 66 H208" stroke="#785834" stroke-width="1.5"/>
        <path d="M196 84 C194 68 202 60 208 60 C214 60 222 68 220 84 Z" fill="#d9ad4e" stroke="#2c241b" stroke-width="1.4"/>
        <path d="M198 73 H218" stroke="#8a6220" stroke-width="1.5"/>
        <circle cx="48" cy="36" r="14" fill="#e6b754" opacity="0.65"/>`;
    } else if (k === 'old') {
      art = `
        <path d="M0 80 Q130 70 260 80 L260 104 L0 104 Z" fill="${ground}"/>
        <path d="M72 82 L76 42 L88 38 L92 82 Z" fill="#9a988e" stroke="#2c241b" stroke-width="1.5"/>
        <path d="M114 84 L118 28 L136 26 L142 84 Z" fill="#aba89e" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M162 82 L166 44 L178 40 L182 82 Z" fill="#8e8c82" stroke="#2c241b" stroke-width="1.5"/>
        <path d="M118 38 L134 38 M122 50 L132 58 M132 50 L122 58" stroke="#626058" stroke-width="1.1" opacity="0.65"/>
        <ellipse cx="128" cy="84" rx="54" ry="7" fill="none" stroke="#7d7a6e" stroke-width="1.2" stroke-dasharray="5 4"/>`;
    } else if (k === 'village') {
      art = `
        <path d="M0 72 Q65 62 130 70 T260 66 L260 104 L0 104 Z" fill="#cfd5b2"/>
        <path d="M0 86 Q80 78 168 88 T260 83 L260 104 L0 104 Z" fill="#89b0be" opacity="0.72"/>
        <path d="M14 92 Q78 85 152 94 T246 90" fill="none" stroke="#faf5e8" stroke-width="1.6" opacity="0.7"/>
        <path d="M16 62 C10 52 18 40 28 42 C34 34 46 38 46 48 C54 52 50 64 40 64 Z" fill="#d9a142" stroke="#2c241b" stroke-width="1.2"/>
        <path d="M214 60 C210 48 218 36 228 38 C236 32 248 38 248 50 C254 56 248 64 236 64 Z" fill="#5b784e" stroke="#2c241b" stroke-width="1.2"/>
        <path d="M142 18 Q147 11 155 10" fill="none" stroke="#9e9688" stroke-width="2" opacity="0.6"/>
        <rect x="46" y="54" width="44" height="24" fill="#ab8356" stroke="#2c241b" stroke-width="1.4"/>
        <path d="M46 62 H90 M46 70 H90" stroke="#6f4f2f" stroke-width="0.9" opacity="0.55"/>
        <path d="M40 56 L68 36 L96 56 Z" fill="#d8b56c" stroke="#2c241b" stroke-width="1.5"/>
        <rect x="61" y="61" width="12" height="10" fill="#f0d591" stroke="#2c241b" stroke-width="1.1"/>
        <rect x="104" y="44" width="56" height="32" fill="#9d7448" stroke="#2c241b" stroke-width="1.5"/>
        <path d="M104 52 H160 M104 60 H160 M104 68 H160" stroke="#624426" stroke-width="0.9" opacity="0.55"/>
        <path d="M96 46 L132 22 L168 46 Z" fill="#8b6942" stroke="#2c241b" stroke-width="1.6"/>
        <rect x="125" y="56" width="14" height="20" fill="#5e4124" stroke="#2c241b" stroke-width="1.2"/>
        <rect x="174" y="55" width="40" height="23" fill="#b0895c" stroke="#2c241b" stroke-width="1.4"/>
        <path d="M174 63 H214 M174 71 H214" stroke="#6f4f2f" stroke-width="0.9" opacity="0.55"/>
        <path d="M168 57 L194 39 L220 57 Z" fill="#d9b974" stroke="#2c241b" stroke-width="1.5"/>`;
    } else {
      // Default: northern log house with roof by material
      const roofCol = sub === 'тёс' ? '#8c6943' : sub === 'дранка' ? '#9e7c54' : sub === 'дёрн' ? '#7b8d56' : '#dab86f';
      art = `
        <path d="M0 78 Q130 70 260 78 L260 104 L0 104 Z" fill="${ground}"/>
        <path d="M22 66 C14 54 24 40 36 42 C42 32 56 36 56 48 C62 54 56 66 44 66 Z" fill="#d8a244" stroke="#2c241b" stroke-width="1.2" opacity="0.9"/>
        <path d="M39 66 V78" stroke="#5e4429" stroke-width="2.2"/>
        <path d="M208 64 C202 52 212 38 224 40 C232 32 246 38 244 50 C250 56 244 66 232 66 Z" fill="#5a774e" stroke="#2c241b" stroke-width="1.2" opacity="0.9"/>
        <path d="M225 66 V78" stroke="#5e4429" stroke-width="2.2"/>
        <path d="M20 79 H70 M26 71 V83 M39 71 V83 M52 71 V83 M65 71 V83 M192 79 H242 M198 71 V83 M211 71 V83 M224 71 V83 M237 71 V83" stroke="#7c5d3a" stroke-width="1.4"/>
        <path d="M162 21 Q168 12 178 10 Q173 16 182 18" fill="none" stroke="#9d9689" stroke-width="2.1" opacity="0.65"/>
        <rect x="152" y="22" width="12" height="18" fill="#8c7d6d" stroke="#2c241b" stroke-width="1.3"/>
        <rect x="74" y="46" width="112" height="36" fill="#ab8356" stroke="#2c241b" stroke-width="1.6"/>
        <path d="M74 54 H186 M74 62 H186 M74 70 H186 M74 77 H186" stroke="#6d4e2d" stroke-width="1" opacity="0.6"/>
        <path d="M62 48 L130 16 L198 48 Z" fill="${roofCol}" stroke="#2c241b" stroke-width="1.7"/>
        <path d="M84 38 L130 18 L176 38 M96 44 L130 28 L164 44" fill="none" stroke="#4d351c" stroke-width="0.9" opacity="0.35"/>
        <rect x="92" y="55" width="15" height="14" fill="#f0d591" stroke="#2c241b" stroke-width="1.3"/>
        <path d="M99.5 55 V69 M92 62 H107" stroke="#6d4e2d" stroke-width="1"/>
        <rect x="150" y="55" width="15" height="14" fill="#f0d591" stroke="#2c241b" stroke-width="1.3"/>
        <path d="M157.5 55 V69 M150 62 H165" stroke="#6d4e2d" stroke-width="1"/>
        <rect x="120" y="56" width="20" height="26" fill="#6f4f2f" stroke="#2c241b" stroke-width="1.4"/>`;
    }

    return `<div class="ci-vig"><svg viewBox="0 0 260 104" aria-hidden="true">
      <defs>
        <radialGradient id="vig_${k}" cx="50%" cy="45%" r="58%">
          <stop offset="0%" stop-color="${sky}"/>
          <stop offset="100%" stop-color="#f5eedc" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="vigc_${k}"><rect x="4" y="4" width="252" height="96" rx="10"/></clipPath>
      </defs>
      <g clip-path="url(#vigc_${k})">
        <rect width="260" height="104" fill="url(#vig_${k})"/>
        ${art}
      </g>
      <rect x="4.5" y="4.5" width="251" height="95" rx="9.5" fill="none" stroke="rgba(154,114,54,0.42)" stroke-width="1.2"/>
    </svg></div>`;
  }

  /* ----- 3. Direct relationship badge between hero and inspected person ----- */
  function relationToHero(h, a) {
    if (!h || !a) return { label: 'Житель острова', tone: 'neutral', mood: 'neutral' };
    if (h.id === a.id) return { label: 'Это вы', tone: 'gold', mood: 'friend' };
    if (h.spouse === a.id) return { label: a.sex === 'f' ? 'Ваша жена' : 'Ваш муж', tone: 'gold', mood: 'friend' };
    if (a.mother === h.id || a.father === h.id) return { label: a.sex === 'f' ? 'Ваша дочь' : 'Ваш сын', tone: 'gold', mood: 'friend' };
    if (h.mother === a.id || h.father === a.id) return { label: a.sex === 'f' ? 'Ваша мать' : 'Ваш отец', tone: 'gold', mood: 'friend' };
    if ((h.mother && h.mother === a.mother) || (h.father && h.father === a.father)) {
      return { label: a.sex === 'f' ? 'Ваша сестра' : 'Ваш брат', tone: 'good', mood: 'friend' };
    }
    const b = (a.bonds && a.bonds[h.id]) || (h.bonds && h.bonds[a.id]);
    if (b) {
      const kind = b[0];
      if (kind === 'enemy') return { label: 'Ваш враг', tone: 'bad', mood: 'foe' };
      if (kind === 'rival') return { label: a.sex === 'f' ? 'Ваша соперница' : 'Ваш соперник', tone: 'bad', mood: 'foe' };
      if (kind === 'love') return { label: a.sex === 'f' ? 'Возлюбленная' : 'Возлюбленный', tone: 'gold', mood: 'friend' };
      if (kind === 'sworn') return { label: 'Побратим', tone: 'good', mood: 'friend' };
      if (kind === 'friend') return { label: a.sex === 'f' ? 'Подруга' : 'Ваш друг', tone: 'good', mood: 'friend' };
      if (kind === 'debt') return { label: a.bonds && a.bonds[h.id] ? 'Обязан вам' : 'Вы обязаны', tone: 'gold', mood: 'friend' };
      if (kind === 'mentor') return { label: 'Наставник', tone: 'good', mood: 'friend' };
      if (kind === 'pupil') return { label: a.sex === 'f' ? 'Ученица' : 'Ученик', tone: 'good', mood: 'friend' };
    }
    const t = (a.trust && a.trust[h.id]) || 0;
    if (t <= -0.35) return { label: a.sex === 'f' ? 'Враждебна к вам' : 'Враждебен к вам', tone: 'bad', mood: 'foe' };
    if (t <= -0.12) return { label: a.sex === 'f' ? 'Недоверчива к вам' : 'Недоверчив к вам', tone: 'bad', mood: 'foe' };
    if (t >= 0.32) return { label: 'Доверяет вам', tone: 'good', mood: 'friend' };
    if (t >= 0.12) return { label: a.sex === 'f' ? 'Расположена к вам' : 'Расположен к вам', tone: 'good', mood: 'friend' };
    if (a.group !== h.group) return { label: 'Из другой общины', tone: 'neutral', mood: 'neutral' };
    return { label: 'Сосед по общине', tone: 'neutral', mood: 'neutral' };
  }

  /* ----- 4. Distinct verbal trait tags (replaces 8 progress bars) ----- */
  function capFirst(s) { return s ? s[0].toUpperCase() + s.slice(1) : ''; }

  function personTraitTags(a) {
    const cands = [];
    const add = (key, val, score) => {
      if (typeof SIM.word !== 'function') return;
      const w = SIM.word(key, val, a);
      if (!w) return;
      const short = w.split(',')[0].trim();
      if (short.length <= 24) cands.push({ text: capFirst(short), score });
    };
    add('ambition', a.ambition, Math.abs((a.ambition || 0.5) - 0.45) + 0.05);
    add('coop', a.coop, Math.abs((a.coop || 0.5) - 0.5));
    add('skill', a.skill, Math.abs((a.skill || 0.5) - 0.5) + 0.04);
    add('norm', a.norm, Math.abs((a.norm || 0.5) - 0.5) * 0.85);
    if (typeof SIM.repLvl === 'function') {
      const r = SIM.repLvl(a);
      if (r >= 0.72 || r <= 0.28) add('rep', r, 0.48);
    }
    if (a.master && typeof TITLE !== 'undefined' && TITLE[a.master]) {
      cands.push({ text: capFirst(TITLE[a.master]), score: 0.9 });
    }
    const seen = new Set();
    return cands.sort((x, y) => y.score - x.score).filter(x => {
      const k = x.text.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).slice(0, 3);
  }

  /* ----- 5. Honest «Что вам известно» facts (КМ1.3 compliant) ----- */
  function knownFactsAbout(h, a, g, favorEntry, noRival) {
    const facts = [];
    const sameGroup = h && a.group != null && a.group === h.group;
    const L = g && S._a.get(g.leader);

    // 0. КМ10.4 Pretender & yard-visiting context right on the person card
    const rival = typeof SIM.heroRival === 'function' ? SIM.heroRival(S) : null;
    if (rival && !rival.quiet && !noRival) {
      if (rival.ch === a.id && rival.meet != null) facts.push({ icon: ICO.warn, cls: 'is-warn', html: `<b>Собирает людей против вас:</b> ${rival.meet ? `сход через ${rival.meet} дн.` : 'сход сегодня'}` });
      else if (rival.ch === a.id) {
        const stTxt = rival.cool ? `но ещё ${rival.wait} деревня никого не выберет` : rival.level === 'ready' ? 'людей хватает для переворота' : rival.level === 'near' ? 'уже близко к перевороту' : 'пока далеко';
        facts.push({ icon: ICO.warn, cls: 'is-warn', html: `<b>Претендент на власть:</b> ${rival.n} из ${rival.needN} голосов (${stTxt})` });
      } else if (rival.you && rival.meet == null) {
        const ry = (rival.yards || []).find(y => y.id === a.id);
        if (ry) {
          const whyTxt = (ry.why || []).length ? ry.why.join(', ') : 'ропщет на порядки';
          facts.push({ icon: ICO.warn, cls: 'is-warn', html: `<b>Склоняется к ${esc(rival.name)}:</b> ${esc(whyTxt)}${ry.thin ? ' · можно вернуть добрым делом' : ''}` });
        }
      }
    }

    // 1. Need from КМ10.1 if applicable
    if (favorEntry && favorEntry.need) {
      facts.push({ icon: ICO.need, html: `<b>Нужда:</b> ${esc(favorEntry.need.text)}`, cls: 'is-need' });
    }

    // 2. Direct personal bond with hero
    const fromHero = h && h.bonds && h.bonds[a.id];
    const fromOther = a.bonds && a.bonds[h.id];
    const hb = fromHero || fromOther;
    if (hb && hb[3]) {
      const badBond = hb[0] === 'enemy' || hb[0] === 'rival';
      const txt = fromHero ? capFirst(esc(hb[3])) : `Помнит: «${esc(hb[3])}»`;
      facts.push({ icon: badBond ? ICO.clash : ICO.bond, cls: badBond ? 'is-warn' : '', html: `${txt} (г. ${Math.floor((hb[1] || 0) / 360)})${typeof evLink === 'function' ? evLink(hb[5]) : ''}` });
    }

    // 3. Visible village standing / role / current work
    if (g && g.home) {
      const job = typeof JOB !== 'undefined' && JOB[a.job] ? JOB[a.job] : '';
      const roof = a.house && !a.lodger ? 'свой дом' : a.house && a.lodger ? 'живёт на постое' : a.shelter ? 'живёт в шалаше' : 'без крыши';
      if (a.role === 'leader') {
        facts.push({ icon: ICO.work, html: `Правит общиной «${esc(g.name)}» (${g.members.length} чел.)` });
      } else if (job || roof) {
        facts.push({ icon: ICO.work, html: `${capFirst([job, roof].filter(Boolean).join(' · '))}` });
      }
    }

    // 4. Family summary (visible to neighbours)
    if (sameGroup || h.spouse === a.id) {
      const sp = a.spouse && S._a.get(a.spouse);
      const kids = S.agents.filter(o => o.mother === a.id || o.father === a.id).length + (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id).length;
      if (sp || kids) {
        const spTxt = sp ? `${a.sex === 'f' ? 'Замужем за' : 'Женат на'} ${typeof personBtn === 'function' ? personBtn(sp.id, a.sex === 'f' ? 'instrumental' : 'prepositional') : esc(sp.name)}` : (a.sex === 'f' ? 'Не замужем' : 'Не женат');
        facts.push({ icon: ICO.kin, html: `${spTxt}${kids ? ` · детей: ${kids}` : ''}` });
      }
    }

    // 5. Known village events involving this person (filtered strictly by SIM.knowsEv)
    if (typeof SIM.knowsEv === 'function' && S.events) {
      const knownEv = S.events.find(e => e && (e.who || []).includes(a.id) && SIM.knowsEv(S, e.id) && e.type !== 'genesis' && e.type !== 'boat');
      if (knownEv && knownEv.text && facts.length < 4) {
        const shortTxt = knownEv.text.length > 88 ? knownEv.text.slice(0, 86) + '…' : knownEv.text;
        facts.push({ icon: ICO.home, html: `${esc(shortTxt)} <small>(г. ${Math.floor((knownEv.t || 0) / 360)})</small>${typeof evLink === 'function' ? evLink(knownEv.id) : ''}` });
      }
    }

    // 6. If outsider or little is known: honest rumor line (matches concept 03)
    if (!sameGroup) {
      facts.push({ icon: ICO.rumor, html: g ? `О делах в «${esc(g.name)}» доходят лишь слухи` : 'О том, что было потом, доходят лишь слухи', cls: 'is-rumor' });
    } else if (L && L === h && a !== h && a.res > 0.45) {
      facts.push({ icon: ICO.warn, html: `Открыто ропщет на ваши порядки в деревне`, cls: 'is-warn' });
    }

    return facts.slice(0, 4);
  }

  /* ----- 6. ИВ6: what he wants and the deeds with him, from the engine (SIM.personDeeds) ----- */
  function deedBtn(x, first) {
    const lock = !x.ok, sure = x.k === 'sure' && !lock && typeof HERO_UI !== 'undefined' && HERO_UI.sure === x.cmd;
    const cls = `ci-act${lock ? ' locked' : (first && !x.risky) || sure ? ' primary' : ''}${x.risky && !lock ? ' risky' : ''}`;
    const attr = x.k === 'winter' ? 'data-winter-open' : x.k === 'deal' ? `data-hero-deal="${x.deal}:${x.to}"`
      : x.k === 'sure' && !sure ? `data-hero-sure="${x.cmd}"`
        : `data-hero-cmd="${x.cmd}${x.to != null ? `:${x.to}` : ''}"`;
    const sub = lock ? capFirst(x.why || '') : sure ? 'Нажмите ещё раз, если решились' : x.sub;
    return `<button type="button" class="${cls}" ${attr}${lock ? ' disabled' : ''}><b>${lock ? ICO.lock : ''}${esc(sure ? `Да: ${x.label.toLowerCase()}` : x.label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
  }
  function buildPersonActions(h, a, D) {
    const out = [];
    if (!h || !a || h.id === a.id) return out;
    // Picking a partner for a ryad from Hero pane
    // only one who fits: the others keep their own deeds, and the card says why not him
    if (typeof HERO_UI !== 'undefined' && typeof pickOn === 'function' && pickOn()) {
      const title = (typeof RYAD_TITLE !== 'undefined' && RYAD_TITLE[HERO_UI.pick]) || 'Рядиться', why = pickWhy(HERO_UI.pick, h, a);
      if (!why) { out.push(`<button type="button" class="ci-act primary" data-hero-with="${a.id}"><b>${esc(title)} ${HERO_UI.pick === 'lodge' ? 'к ' + esc(SIM.nameCase(a, 'dative')) : 'у ' + esc(SIM.nameCase(a, 'genitive'))}</b><small>Выбран для уговора</small></button>`); return out; }
      out.push(`<button type="button" class="ci-act locked" disabled><b>${ICO.lock}${esc(title)}</b><small>${esc(capFirst(why))}</small></button>`);
    }
    // С1.2 Live day deed right from the person card (helpField / resumeWood)
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.cardActionHtml) {
      const dsHtml = DAY_SCENE.cardActionHtml(a);
      if (dsHtml) out.push(dsHtml);
    }
    for (const x of (D && D.acts) || []) if (out.length < 3) out.push(deedBtn(x, !out.length));
    return out;
  }
  function wantHtml(D, a) {
    if (!D || !D.want) return '';
    const link = D.link === 'aim' ? `Это по вашему делу: «${esc(D.aim)}»` : D.link === 'deed' ? 'Вы недавно имели с ним дело'.replace('ним', a.sex === 'f' ? 'ней' : 'ним') : '';
    return `<div class="ci-sec ci-want${D.link ? ' is-linked' : ''}"><h4 class="ci-kicker">Чего ${a.sex === 'f' ? 'она' : 'он'} хочет</h4><p>${esc(D.want.text)}</p>${link ? `<small>${link}</small>` : ''}</div>`;
  }

  /* ----- 7. Render Character Inspector in Style V (03-character-inspector.jpg) ----- */
  function renderCampaignPersonCard(a) {
    const el = $('card');
    if (!el || !a) return;
    const active = document.activeElement;
    if (STATE.personId === a.id && active && ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName) && el.contains(active) && active.closest('.oath-form,.dl-person')) return;
    if (STATE.personId !== a.id) { STATE.personId = a.id; STATE.tab = 'who'; }

    const h = heroA();
    const g = a.group != null && S._g.get(a.group);
    const L = g && S._a.get(g.leader);
    const rel = relationToHero(h, a);
    const tags = personTraitTags(a);
    const sameG = h && a.group != null && a.group === h.group;

    // Favor info (КМ10.1)
    let favorInfo = null;
    if (typeof SIM.heroFavors === 'function') {
      const all = SIM.heroFavors(S);
      const entry = all && (all.list || []).find(x => x.id === a.id);
      if (entry) favorInfo = { all, entry };
    }

    const roleShort = !g ? 'Одиночка'
      : a.role === 'leader' ? (g.home ? 'Вождь' : 'Вожак')
        : a.role === 'lt' ? (a.sex === 'f' ? 'Старшая' : 'Старший')
          : a.role === 'retainer' ? 'Дружинник'
            : a.master && typeof TITLE !== 'undefined' && TITLE[a.master] ? capFirst(TITLE[a.master])
              : (g.home ? (a.sex === 'f' ? 'Общинница' : 'Общинник') : 'В ватаге');

    const port = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(a, { tag: 'insp', mood: rel.mood }) : '';
    const whoLbl = a.sex === 'f' ? 'Кто она' : 'Кто он';

    let bodyHtml = '';
    if (STATE.tab === 'who') {
      // ИВ6: first what lies between you, what he wants, the deeds that fit now; then what else is known
      const voice = typeof voiceCardHtml === 'function' ? voiceCardHtml(a) : '';
      const D = h && a.id !== h.id && typeof SIM.personDeeds === 'function' ? SIM.personDeeds(S, a.id) : null;
      const wk = D && D.want ? D.want.k : '';
      const facts = knownFactsAbout(h, a, g, favorInfo && wk !== 'need' ? favorInfo.entry : null, wk === 'power' || wk === 'rival');
      const acts = buildPersonActions(h, a, D);
      const msg = typeof HERO_UI !== 'undefined' && HERO_UI.msg && HERO_UI.msgT === S.tick && HERO_UI.msgWho === a.id ? `<p class="note ci-msg">${esc(HERO_UI.msg)}</p>` : '';
      bodyHtml = `
        ${h && a.id !== h.id && typeof pastHtml === 'function' ? pastHtml(a) : ''}
        ${wantHtml(D, a)}
        ${acts.length || msg ? `<div class="ci-sec ci-deeds"><h4 class="ci-kicker">Ваши дела с ${esc(nameInstr(a))}</h4>${msg}<div class="ci-acts">${acts.join('')}</div></div>` : ''}
        ${typeof oathPersonSectionHtml === 'function' ? oathPersonSectionHtml(a) : ''}
        ${typeof daylifePersonSectionHtml === 'function' ? daylifePersonSectionHtml(a) : ''}
        ${typeof meetHtml === 'function' && h && a.id !== h.id ? meetHtml(a, true) : ''}
        <div class="ci-sec">
          <h4 class="ci-kicker">Что вам известно</h4>
          <ul class="ci-facts">${facts.map(f => `<li class="${f.cls || ''}"><span class="ci-fico">${f.icon}</span><span>${f.html}</span></li>`).join('')}</ul>
        </div>
        ${tags.length ? `<div class="ci-tags">${tags.map(t => `<span class="ci-tag">${esc(t.text)}</span>`).join('')}</div>` : ''}
        ${voice}
        <div class="ci-foot-acts">
          <button type="button" id="cfollow" aria-pressed="${follow}">${follow ? 'Не следить' : 'Следить'}</button>
          ${g && g.home ? `<button type="button" data-vcard="${g.id}">Деревня</button><button type="button" data-vh="${g.id}">История</button>` : ''}
        </div>`;
    } else if (STATE.tab === 'ties') {
      const fam = typeof famTxt === 'function' ? famTxt(a, g, L) : '';
      // Filter named bonds: show own/family/same-village or known events
      const bs = Object.entries(a.bonds || {}).map(([id, b]) => [S._a.get(+id), b])
        .filter(([o, b]) => o && (b[0] !== 'love' || a.id === h.id || o.id === h.id || (typeof SIM.knowsEv === 'function' && b[5] && SIM.knowsEv(S, b[5]))))
        .sort((x, y) => ((typeof BOND_ORDER !== 'undefined' ? BOND_ORDER[x[1][0]] : 5) - (typeof BOND_ORDER !== 'undefined' ? BOND_ORDER[y[1][0]] : 5)) || y[1][2] - x[1][2]);
      const bondsHtml = bs.length
        ? `<ul class="ci-list">${bs.slice(0, 10).map(([o, b]) => `<li>${typeof personBtn === 'function' ? personBtn(o.id) : esc(o.name)} — <b>${esc(SIM.bondLabel(a, o, b[0]))}</b><br><small>${esc(b[3])}, г. ${Math.floor((b[1] || 0) / 360)}${typeof evLink === 'function' ? evLink(b[5]) : ''}</small></li>`).join('')}</ul>`
        : '<p class="note">Заметных личных связей пока нет.</p>';
      const chiefLine = sameG && g && L && L !== a
        ? (() => { const t = a.trust[L.id] || 0; return `<p class="rel">К вождю ${esc(L.name)}: <b>${t > 0.3 ? 'доверяет' : t > 0 ? 'скорее доверяет' : t > -0.2 ? 'присматривается' : 'не доверяет'}</b>.</p>`; })()
        : '';
      bodyHtml = `
        ${fam ? `<div class="ci-sec"><h4 class="ci-kicker">Семья и род</h4>${fam}</div>` : ''}
        ${chiefLine}
        <div class="ci-sec"><h4 class="ci-kicker">Ближние и недруги</h4>${bondsHtml}</div>`;
    } else if (STATE.tab === 'yard') {
      const yHtml = typeof yardHtml === 'function' ? yardHtml(a) : '';
      const fHtml = typeof faithTxt === 'function' ? faithTxt(a, g) : '';
      const hHtml = typeof homeTxt === 'function' ? homeTxt(a, g) : '';
      const wealthLine = sameG ? `<p class="rel"><b>Запас:</b> ${typeof measW === 'function' ? esc(measW(a.wealth)) : a.wealth.toFixed(1)}${a.made ? ` · сделал орудий: ${a.made}` : ''}.</p>` : '';
      bodyHtml = `
        ${wealthLine}
        ${yHtml || '<p class="note">Своего двора в деревне пока нет.</p>'}
        ${fHtml}${hHtml}`;
    } else {
      // Tab: Память (life chronicle + witness)
      const wit = typeof witnessTxt === 'function' ? witnessTxt(a, g) : '';
      const bio = (a.bio || []).slice(-14).reverse();
      const bioHtml = bio.length
        ? `<ol class="ci-bio">${bio.map(b => `<li><time>г. ${Math.floor((b[0] || 0) / 360)}</time><span>${esc(b[2])}${b[3] && typeof evLink === 'function' ? evLink(b[3]) : ''}</span></li>`).join('')}</ol>`
        : '<p class="note">Заметных событий в памяти ещё немного.</p>';
      bodyHtml = `
        ${wit ? `<div class="ci-sec"><h4 class="ci-kicker">Помнит своими глазами</h4>${wit}</div>` : ''}
        <div class="ci-sec"><h4 class="ci-kicker">Летопись жизни</h4>${bioHtml}</div>`;
    }

    const tabs = [
      ['who', whoLbl],
      ['ties', 'Связи'],
      ['yard', 'Двор'],
      ['mem', 'Память']
    ].map(([k, lbl]) => `<button type="button" class="ci-tab${STATE.tab === k ? ' on' : ''}" data-ci-tab="${k}">${lbl}</button>`).join('');

    put(el, `<div class="ci-wrap">
      <div class="ci-head">
        <div class="ci-port">${port}</div>
        <div class="ci-meta">
          <h3 class="ci-name">${esc(a.name)}</h3>
          <p class="ci-sub">${esc(roleShort)}${g ? ` · «${esc(g.name)}»` : ''} · ${esc(ageWords(a.age))}</p>
          <span class="ci-rel tone-${rel.tone}">${esc(rel.label)}</span>
        </div>
      </div>
      <div class="ci-tabs" role="tablist">${tabs}</div>
      <div class="ci-body">${bodyHtml}</div>
    </div>`);
  }

  /* ----- 8. Render House & Building Cards in Style V (04-building-inspector.jpg) ----- */
  function renderCampaignHouseCard() {
    const el = $('card');
    if (!el || !selHouse || typeof SIM.houseView !== 'function') return false;
    const hv = SIM.houseView(S, selHouse.gid, selHouse.hid);
    const obj = typeof selectedHouseObj === 'function' ? selectedHouseObj() : null;
    if (!hv || !obj) { selHouse = null; el.innerHTML = EMPTY; return true; }

    const h = heroA();
    const isHeroHouse = h && h.house === selHouse.hid && h.group === selHouse.gid;
    const title = capFirst(hv.word || 'Изба');
    const yrB = Math.floor((hv.built || 0) / 360);
    const badge = obj.h.ruined
      ? { text: obj.h.rotted ? 'Развалины' : 'Погорелец', tone: 'bad' }
      : isHeroHouse ? { text: 'Ваш дом', tone: 'gold' }
        : hv.worn ? { text: 'Обветшала', tone: 'warn' }
          : { text: 'Крепкая', tone: 'good' };

    const bullets = [];
    const mineH = typeof builtLineHtml === 'function' ? builtLineHtml(selHouse.gid, selHouse.hid, true) : ''; // КМ11.4
    if (mineH && /class="hero-built mine"/.test(mineH)) bullets.push(mineH.replace(/^<p class="([^"]*)">|<\/p>$/g, (m, c) => c ? `<span class="${c}">` : '</span>'));
    const roofWord = hv.roof && hv.roof.word ? hv.roof.word : 'солома';
    bullets.push(`<b>Кровля и сруб:</b> ${esc(roofWord)} · поставлена в г. ${yrB}${hv.builder ? ` (${esc(hv.builder)})` : ''}`);
    if (hv.owner) {
      bullets.push(`<b>Хозяин:</b> ${hv.ownerId ? personBtn(hv.ownerId) : esc(hv.owner)}${hv.lot ? ` · ${hv.lot.street === 0 ? 'главная улица' : `улица ${hv.lot.street + 1}`}` : ''}`);
    }
    if (hv.people && hv.people.length) {
      bullets.push(`<b>Живут здесь:</b> ${hv.people.map(p => personBtn(p.id)).join(', ')}${hv.kids ? ` и ${hv.kids} мал.` : ''}`);
    } else {
      bullets.push(`<b>Сейчас здесь:</b> дом пустует`);
    }
    if (hv.out && hv.out.length) bullets.push(`<b>Во дворе:</b> ${esc(hv.out.join(', '))}`);

    const warn = obj.h.ruined ? 'Дом разрушен — жить в нём нельзя.'
      : hv.worn ? 'Сруб обветшал: скоро понадобится починка.' : '';

    const acts = [];
    if (h && h.group === selHouse.gid && !h.house && hv.ownerId && hv.ownerId !== h.id && !obj.h.ruined) {
      acts.push(`<button type="button" class="ci-act primary" data-hero-deal="lodge:${hv.ownerId}"><b>Проситься на постой</b><small>Поговорить с хозяином ${esc(hv.owner)} о крове на зиму</small></button>`);
    }

    const evs = (hv.events || []).slice(-3).reverse();
    put(el, `<div class="ci-wrap ci-place">
      ${placeVignetteSvg('house', roofWord)}
      <div class="ci-phead">
        <h3 class="ci-name">${esc(title)}</h3>
        <p class="ci-psub">Жилой двор · «${esc(hv.village)}» <span class="ci-badge tone-${badge.tone}">${esc(badge.text)}</span></p>
      </div>
      <ul class="ci-bullets">${bullets.map(b => `<li>${b}</li>`).join('')}</ul>
      ${warn ? `<div class="ci-warn">${ICO.warn}<span>${esc(warn)}</span></div>` : ''}
      ${acts.length ? `<div class="ci-sec"><h4 class="ci-kicker">Ваши дела на этом месте</h4><div class="ci-acts">${acts.join('')}</div></div>` : ''}
      ${evs.length ? `<div class="ci-sec"><h4 class="ci-kicker">Память двора</h4><ul class="ci-list">${evs.map(e => `<li>г. ${Math.floor((e.t || 0) / 360)} — ${esc(e.text || e.what || '')}${e.id && typeof evLink === 'function' ? evLink(e.id) : ''}</li>`).join('')}</ul></div>` : ''}
      <div class="ci-foot-acts">
        <button type="button" data-vcard="${selHouse.gid}">О деревне</button>
        <button type="button" data-vh="${selHouse.gid}">История</button>
        <button type="button" data-orbit="${selHouse.gid}">Облёт</button>
      </div>
    </div>`);
    return true;
  }

  function renderCampaignThingCard() {
    const el = $('card'), t = typeof selThing !== 'undefined' ? selThing : null;
    if (!el || !t) return false;
    const h = heroA();

    if (t.kind === 'build') {
      const g = S._g.get(t.gid), b = g && (g.builds || []).find(x => x.id === t.bid);
      if (!g || !b) return false;
      const word = typeof thingWord === 'function' ? capFirst(thingWord(b.kind)) : capFirst(b.kind);
      const yrB = Math.floor((b.built || 0) / 360);
      const badge = b.state === 'ruin' ? { text: 'Развалины', tone: 'bad' }
        : b.state === 'burned' ? { text: 'Сгорела', tone: 'bad' }
          : (b.wear || 0) > 0.72 ? { text: 'Обветшала', tone: 'warn' }
            : { text: 'Крепкая', tone: 'good' };

      const bullets = [];
      const mineLine = typeof builtLineHtml === 'function' ? builtLineHtml(g.id, b.id) : ''; // КМ11.4: who it is to you
      if (mineLine) bullets.push(mineLine.replace(/^<p class="([^"]*)">|<\/p>$/g, (m, c) => c ? `<span class="${c}">` : '</span>'));
      const bAgeY = typeof buildingAgeYears3D === 'function' ? buildingAgeYears3D(S, b.built) : Math.max(0, Math.floor((S.tick || 0) / 360) - yrB);
      const bAgeTxt = typeof buildingAgeWords3D === 'function' ? buildingAgeWords3D(bAgeY) : '';
      const bTag = typeof buildingOwnerTag3D === 'function' ? buildingOwnerTag3D(S, b, g.id) : null;
      const appInfo = typeof personNameAndVerb3D === 'function' ? personNameAndVerb3D(S, b.approvedBy) : null;
      const appHtml = (!mineLine && bTag === 'hero')
        ? ' · <b>★ по вашему приказу</b>'
        : appInfo
          ? ` · ${appInfo.verb} ${appInfo.alive ? personBtn(b.approvedBy) : esc(appInfo.name)}${bTag === 'line' ? ' (ваш род)' : ''}`
          : '';
      bullets.push(`<b>Построена:</b> г. ${yrB}${bAgeTxt ? ` (${esc(bAgeTxt)})` : ''}${appHtml}`);
      const ownTxt = b.owner?.type === 'family' && S._a.get(b.owner.id) ? `хозяин ${personBtn(b.owner.id)}` : b.owner?.type === 'faith' ? 'принадлежит вере деревни' : 'общее владение деревни';
      bullets.push(`<b>Права и доли:</b> ${ownTxt}`);

      // Rights linked to this village/mill
      if (b.kind === 'mill' && typeof SIM.rightsOf === 'function') {
        const rs = (SIM.rightsOf(S, { group: g.id }) || []).concat(h ? SIM.rightsOf(S, h.id).filter(r => r.of === g.id) : []).slice(0, 2);
        for (const r of rs) {
          bullets.push(`<b>Уговор:</b> ${esc(r.word)}${r.basisText ? ` (${esc(r.basisText)})` : ''}${r.basis && typeof evLink === 'function' ? evLink(r.basis) : ''}`);
        }
      }
      if (b.kind === 'granary') bullets.push(`<b>В амбаре:</b> ${typeof goodsTxt === 'function' ? goodsTxt(g.treasury, 'food') : Math.round(g.treasury)} на ${g.members.length} едоков`);
      if (b.kind === 'well' && g.wsrc) bullets.push(`<b>Вода:</b> ${Math.round(g.wd || 0)} шагов${g.dirty > 0.35 ? ' · вода мутная' : ' · чистая'}`);

      const jobs = (typeof WORK_AT !== 'undefined' && WORK_AT[b.kind]) || [];
      const workers = g.members.map(id => S._a.get(id)).filter(a => a && jobs.includes(a.job));
      if (workers.length) bullets.push(`<b>Сейчас здесь:</b> ${workers.slice(0, 4).map(a => personBtn(a.id)).join(', ')}`);

      const warn = b.state === 'ruin' || b.state === 'burned' ? 'Постройка не работает — нужно отстроить заново.'
        : (b.wear || 0) > 0.72 ? 'Требуется починка, иначе обрушится.'
          : (b.kind === 'well' && g.dirty > 0.35) ? 'Вода мутная: люди чаще болеют.' : '';

      const pActs = typeof heroPlaceActs === 'function' ? heroPlaceActs(g, b.kind) : '';
      const raiseBlock = typeof raiseCardHtml === 'function' ? raiseCardHtml(g, b) : '';
      const bizBlock = typeof businessBuildSectionHtml === 'function' ? businessBuildSectionHtml(g, b) : '';
      put(el, `<div class="ci-wrap ci-place">
        ${placeVignetteSvg(b.kind)}
        <div class="ci-phead">
          <h3 class="ci-name">${esc(word)}</h3>
          <p class="ci-psub">Постройка · «${esc(g.name)}» <span class="ci-badge tone-${badge.tone}">${esc(badge.text)}</span></p>
        </div>
        <ul class="ci-bullets">${bullets.map(x => `<li>${x}</li>`).join('')}</ul>
        ${warn ? `<div class="ci-warn">${ICO.warn}<span>${esc(warn)}</span></div>` : ''}
        ${raiseBlock ? `<div class="ci-sec">${raiseBlock}</div>` : ''}
        ${bizBlock}
        ${pActs ? `<div class="ci-sec"><h4 class="ci-kicker">Ваши дела на этом месте</h4><div class="ci-acts-raw">${pActs}</div></div>` : ''}
        <div class="ci-foot-acts">
          <button type="button" data-vcard="${g.id}">О деревне</button>
          <button type="button" data-vh="${g.id}">История</button>
        </div>
      </div>`);
      return true;
    }

    if (t.kind === 'field') {
      const g = S._g.get(t.gid), f = g && g.fields && g.fields[t.fi];
      if (!g || !f) return false;
      const o = f.owner != null && S._a.get(f.owner);
      const fert = (f.fert || 0) >= 0.75 ? { t: 'Тучное', tone: 'good' } : (f.fert || 0) >= 0.45 ? { t: 'Доброе', tone: 'gold' } : { t: 'Скудное', tone: 'warn' };
      const yr0 = Math.floor((S.tick || 0) / 360), sown = f.cropYear === yr0 && f.sown, sIdx = SIM.seasonOf(S.tick, S.climate);
      const crop = sown ? (sIdx === 3 ? 'хлеб поспел' : f.tended ? 'засеяно и прополото' : 'засеяно') : sIdx === 0 ? 'под снегом' : 'ждёт пахоты';
      const share = f.share && SIM.dealView ? SIM.dealView(S, f.share) : null;
      const pledge = f.pledge && SIM.dealView ? SIM.dealView(S, f.pledge) : null;

      const bullets = [
        `<b>Состояние:</b> ${esc(crop)}`,
        `<b>Владелец:</b> ${o ? personBtn(o.id) : g.land === 'private' ? 'без хозяина' : 'общее поле деревни'}`
      ];
      if (share) bullets.push(`<b>Исполу:</b> ${esc(share.what || '')}${share.askerName ? ` — пашет ${esc(share.askerName)}` : ''}${typeof evLink === 'function' ? evLink(share.ev) : ''}`);
      if (pledge) bullets.push(`<b>В залоге:</b> ${esc(pledge.what || '')}${typeof evLink === 'function' ? evLink(pledge.ev) : ''}`);

      const pActs = typeof heroPlaceActs === 'function' ? heroPlaceActs(g, 'field', f) : '';
      put(el, `<div class="ci-wrap ci-place">
        ${placeVignetteSvg('field')}
        <div class="ci-phead">
          <h3 class="ci-name">Пашня</h3>
          <p class="ci-psub">Угодье · «${esc(g.name)}» <span class="ci-badge tone-${fert.tone}">${esc(fert.t)}</span></p>
        </div>
        <ul class="ci-bullets">${bullets.map(x => `<li>${x}</li>`).join('')}</ul>
        ${pledge ? `<div class="ci-warn">${ICO.warn}<span>Поле находится в залоге.</span></div>` : ''}
        ${pActs ? `<div class="ci-sec"><h4 class="ci-kicker">Ваши дела на этом месте</h4><div class="ci-acts-raw">${pActs}</div></div>` : ''}
        <div class="ci-foot-acts"><button type="button" data-vcard="${g.id}">О деревне</button></div>
      </div>`);
      return true;
    }

    if (t.kind === 'place') {
      const p = (S.places || []).find(x => x.id === t.id);
      if (!p) return false;
      const unfound = typeof unfoundPlaceHtml === 'function' ? unfoundPlaceHtml(p) : ''; // КМ11.3: known only once visited
      if (unfound) { el.innerHTML = unfound; return true; }
      const ov = p.old && SIM.oldView ? SIM.oldView(S).find(o => o.id === p.id) : null;
      const sv = p.seal && SIM.ownView ? SIM.ownView(S).sealed : null;
      const kind = ov ? ({ ring: 'Каменный круг Прежних', ford: 'Старый брод Прежних', mound: 'Курган Прежних', spring: 'Запертый родник Прежних' }[ov.old] || 'След Прежних') : 'Памятное место';
      const badge = ov?.defiled ? { text: 'Осквернено', tone: 'bad' } : ov?.sacred ? { text: 'Святое', tone: 'gold' } : { text: 'Древнее', tone: 'neutral' };
      const bullets = [`<b>Происхождение:</b> ${p.t > 0 ? `с г. ${Math.floor(p.t / 360)}` : 'стояло на острове до первых лодок'}`];
      const stonesTxt = typeof stonesPlaceText === 'function' ? stonesPlaceText(p) : '';
      if (stonesTxt) bullets.push(`<b>Счёт камней:</b> ${esc(stonesTxt)}`);
      if (sv) {
        const stTxt = { sealed: 'Ключ завален камнями: воды нет', digging: `Камни разбирают: ${Math.round(100 * sv.dug / sv.need)} %`, bitter: 'Вода горькая', fresh: 'Вода пресная, не сохнет в засуху', salt: 'Вода солёная' }[sv.st];
        if (stTxt) bullets.push(`<b>Родник:</b> ${esc(stTxt)}`);
      }
      if (ov && ov.tales && ov.tales.length) {
        bullets.push(`<b>Предание:</b> «${esc(ov.tales[0].village)}» — ${esc(ov.tales[0].tale)}`);
      }
      const pActs = typeof heroPlaceActs === 'function' && sv ? heroPlaceActs(null, 'sealed', sv) : '';
      put(el, `<div class="ci-wrap ci-place">
        ${placeVignetteSvg('old')}
        <div class="ci-phead">
          <h3 class="ci-name">${esc(p.name)}</h3>
          <p class="ci-psub">${esc(kind)} <span class="ci-badge tone-${badge.tone}">${esc(badge.text)}</span></p>
        </div>
        <ul class="ci-bullets">${bullets.map(x => `<li>${x}</li>`).join('')}</ul>
        ${pActs ? `<div class="ci-sec"><h4 class="ci-kicker">Ваши дела на этом месте</h4><div class="ci-acts-raw">${pActs}</div></div>` : ''}
      </div>`);
      return true;
    }

    if (t.kind === 'village') {
      const g = S._g.get(t.gid);
      if (!g || !g.home) return false;
      const r = typeof RC !== 'undefined' && RC.get(g.id) || (SIM.regime ? SIM.regime(S, g) : null);
      const L = S._a.get(g.leader);
      const bullets = [
        `<b>Население:</b> ${g.members.length} чел. · основана в г. ${Math.floor((g.founded || 0) / 360)}`,
        `<b>Глава:</b> ${L ? personBtn(L.id) : 'нет'}${r ? ` · ${esc(r.type.toLowerCase())}` : ''}`,
        `<b>Общий амбар:</b> ${typeof goodsTxt === 'function' ? goodsTxt(g.treasury, 'food') : Math.round(g.treasury)}`
      ];
      const warn = g.thirst ? 'Деревня страдает от жажды!' : g.sick ? 'В деревне ходит мор!' : '';
      put(el, `<div class="ci-wrap ci-place">
        ${placeVignetteSvg('village')}
        <div class="ci-phead">
          <h3 class="ci-name">«${esc(g.name)}»</h3>
          <p class="ci-psub">Поселение острова <span class="ci-badge tone-${h && h.group === g.id ? 'gold' : 'neutral'}">${h && h.group === g.id ? 'Ваша деревня' : 'Соседи'}</span></p>
        </div>
        <ul class="ci-bullets">${bullets.map(x => `<li>${x}</li>`).join('')}</ul>
        ${warn ? `<div class="ci-warn">${ICO.warn}<span>${esc(warn)}</span></div>` : ''}
        ${typeof seenHtml === 'function' ? seenHtml(g.id) : ''}
        <div class="ci-foot-acts">
          <button type="button" data-vh="${g.id}">Летопись деревни</button>
          <button type="button" data-orbit="${g.id}">Облёт</button>
        </div>
      </div>`);
      return true;
    }

    return false;
  }

  /* ----- 9. Wrap global card/renderHouseCard/renderThingCard cleanly ----- */
  if (_origCard) {
    card = function () {
      if (!useCampaignCard()) return _origCard();
      if (!sel) {
        if (selHouse) { renderHouseCard(); return; }
        if (typeof selThing !== 'undefined' && selThing) { renderThingCard(); return; }
        return _origCard();
      }
      selHouse = null;
      const a = S._a && S._a.get(sel);
      if (!a) return _origCard();
      renderCampaignPersonCard(a);
      if (typeof aimRender === 'function') aimRender(); // ИВ6: «Моё дело» steps aside at once
    };
  }
  if (_origHouse) {
    renderHouseCard = function () {
      if (!useCampaignCard()) return _origHouse();
      if (!renderCampaignHouseCard()) _origHouse();
    };
  }
  if (_origThing) {
    renderThingCard = function () {
      if (!useCampaignCard()) return _origThing();
      if (!renderCampaignThingCard()) _origThing();
    };
  }

  /* ----- ИВ6: a deed clicked on the card — the card answers, not only the hero's sheet ----- */
  if (typeof heroOrder === 'function') {
    const _order = heroOrder;
    heroOrder = async function (...args) {
      const r = await _order(...args);
      if (sel != null && useCampaignCard() && typeof card === 'function') card();
      return r;
    };
  }
  document.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('#card [data-hero-cmd], #card [data-hero-sure]');
    if (!t || !useCampaignCard() || typeof HERO_UI === 'undefined') return;
    HERO_UI.msgWho = sel;
    if (t.dataset.heroSure) setTimeout(() => card(), 0);
  });

  // the lab (tools/deeds-check.mjs --page): the hero's sheet, a neighbour's card, a deed clicked on it
  window.__labDeeds = {
    sheet() {
      if (typeof heroRender === 'function') heroRender(true);
      const P = $('heroPane'); if (!P) return null;
      const out = (q, inSet) => [...P.querySelectorAll(q)].some(x => inSet ? !x.closest('.hero-settings') : true);
      return { feast: out('[data-hero-cmd="feast"]'), challenge: out('[data-hero-sure="challenge"],[data-hero-cmd="challenge"]'), court: out('[data-hero-form="court"],[data-hero-cmd^="court:"]'),
        settings: !!P.querySelector('.hero-settings [data-hero-wrong]') && !out('[data-hero-wrong]', true) && !out('[data-habit-low]', true) };
    },
    peek() {
      const h = heroA(), g = h && S._g.get(h.group);
      return { tick: S.tick, decide: !!S.hero.decide, home: !!(g && g.home), list: g ? g.members.filter(i => i !== h.id).slice(0, 8).map(i => { const d = SIM.personDeeds(S, i); return d && [S._a.get(i).name, d.want && d.want.text, d.acts.map(x => x.label + (x.ok ? '' : ' ✗')), d.link]; }) : [] };
    },
    pick() {
      const h = heroA(), g = h && S._g.get(h.group); if (!g) return null;
      const ids = g.members.filter(id => id !== h.id);
      const D = id => SIM.personDeeds(S, id);
      return ids.find(id => { const d = D(id); return d && d.want && d.acts.some(x => x.ok && x.k === 'cmd'); }) ?? ids.find(id => { const d = D(id); return d && d.want && d.acts.length; }) ?? null;
    },
    card() {
      const id = this.pick(); if (id == null) return null;
      sel = id; follow = false; card();
      const el = $('card'), secs = [...el.querySelectorAll('.ci-kicker')].map(x => x.textContent);
      const at = re => secs.findIndex(t => re.test(t));
      return { id, name: S._a.get(id).name, want: at(/хочет/) >= 0, wantText: (el.querySelector('.ci-want p') || {}).textContent || '', acts: at(/Ваши дела/) >= 0,
        order: at(/Ваши дела/), facts: at(/известно/), n: el.querySelectorAll('.ci-deeds .ci-act').length };
    },
    async click() {
      const b = $('card').querySelector('.ci-deeds .ci-act[data-hero-cmd]:not(:disabled)'); if (!b) return { ok: false, why: 'no deed to click' };
      const n = (S.dayIntents || []).length, label = b.querySelector('b').textContent;
      b.click();
      for (let i = 0; i < 40 && !($('card').querySelector('.ci-msg')); i++) await new Promise(r => setTimeout(r, 50));
      const d = (S.dayIntents || [])[(S.dayIntents || []).length - 1];
      return { ok: (S.dayIntents || []).length > n, label, kind: d && d.kind, msg: ($('card').querySelector('.ci-msg') || {}).textContent || '' };
    }
  };

  /* ----- 10. Tab switch clicks inside #card ----- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('[data-ci-tab]');
    if (!t || !useCampaignCard()) return;
    STATE.tab = t.dataset.ciTab;
    card();
  });

  return { state: STATE, placeVignetteSvg };
})();
