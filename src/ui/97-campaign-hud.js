/* ---------- И4 (Шаг 1): Титульный экран и чистый пергаментный HUD кампании (Стиль В) ---------- */
// Implements the «Живая летописная миниатюра» (Style V) campaign shell and full-bleed title screen
// from docs/UI_VISION.md and docs/assets/concept-v2/00-isleborn-title.jpg + 01-explore-clean.jpg.
// Observer mode («Атлас Эпох») and src/engine/ remain completely untouched.

const CAMP_HUD = (() => {
  /* ----- 1. Deterministic watercolor-ink SVG portrait generator ----- */
  function hash32(n) {
    let x = (n | 0) ^ 0x9e3779b9;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return (x ^ (x >>> 16)) >>> 0;
  }

  function pick(arr, h, shift) {
    return arr[(h >>> shift) % arr.length];
  }

  // How a person looks: the card and the figure in the yard (61-people3d) take the same hair, beard, scarf and cloak from here
  function portraitLook(a) {
    const id = Number.isFinite(a.face) ? a.face : Number.isFinite(a.id) ? Math.abs(a.id) : 1; // «За морем»: a guest is known by the same face
    const h = hash32(id * 2654435761 + (a.sex === 'f' ? 97 : 13));
    const female = a.sex === 'f';
    const age = Math.max(16, Math.floor(a.age || 25));
    const isLeader = a.role === 'leader';
    const isRetainer = a.role === 'retainer' || a.job === 'retainer';
    const isPriest = a.role === 'priest' || a.job === 'priest';
    const isElder = age >= 50;
    const isGrey = age >= 46;
    const isWhite = age >= 58;

    const skins = ['#ecd0b2', '#e5c3a1', '#f0d6bc', '#ddb793', '#e8c7a6'];
    const skin = pick(skins, h, 0);
    const skinShade = '#c99f7a';

    const youngHairs = ['#4e3524', '#6d4b2d', '#8c5a32', '#3a291e', '#9c6e3d', '#5c3c28'];
    const hair = isWhite ? '#c9c2b6' : isGrey ? '#8a8278' : pick(youngHairs, h, 3);
    const hairDark = isWhite ? '#9c9487' : isGrey ? '#5f5951' : '#2a1d14';

    const cloaks = isLeader
      ? ['#5a392a', '#35493a', '#4a3644', '#6b4228']
      : isRetainer
        ? ['#434b52', '#4c3e32', '#38464c']
        : isPriest
          ? ['#686153', '#49545c', '#5d4d3e']
          : ['#4a6349', '#6e583b', '#4d5d6b', '#754e3c', '#5e6446', '#695343'];
    const cloak = pick(cloaks, h, 6);
    const tunic = isLeader ? '#d9caa8' : isPriest ? '#e2d7be' : pick(['#d5c5a5', '#c8b896', '#cbb694', '#d9ccb2'], h, 9);
    const scarfColor = pick(['#d9ccb0', '#c7b089', '#9c5243', '#5f7359', '#566875'], h, 12);
    const hasBeard = !female && (age >= 22 || ((h >>> 15) & 3) > 0);
    const fullBeard = hasBeard && (age >= 32 || isLeader || ((h >>> 17) & 1) === 1);
    const hasHeadscarf = female && (!!a.spouse || age >= 30 || ((h >>> 18) & 1) === 1);
    const hasFurCollar = isLeader || (age >= 42 && (a.wealth || 0) >= 8);
    return { id, h, female, age, isLeader, isRetainer, isPriest, isElder, skin, skinShade, hair, hairDark, cloak, tunic, scarfColor, hasBeard, fullBeard, hasHeadscarf, hasFurCollar };
  }

  // Builds an inline watercolor & iron-gall ink portrait SVG from real agent fields
  function portraitSvg(a, opts = {}) {
    if (!a) return '';
    const { id, h, female, isLeader, isElder, skin, skinShade, hair, hairDark, cloak, tunic, scarfColor, hasBeard, fullBeard, hasHeadscarf, hasFurCollar } = portraitLook(a);

    const bgGrad = isLeader
      ? ['#efe3c6', '#d8c296']
      : female
        ? ['#f1e7cf', '#dec9a4']
        : ['#ede2c8', '#d5c4a1'];

    const uid = `p${id}_${(opts.tag || 'h')}_${(h & 0xff)}`;
    const browTilt = isLeader ? 1.2 : ((h >>> 20) % 3) - 1;
    const mouthSmile = opts.mood === 'foe' ? -1.8 : opts.mood === 'friend' ? 1.6 : ((h >>> 22) % 3) - 0.5;
    const jawW = female ? 13.5 : 15;
    const faceTop = 21;

    // Hair back layer
    let hairBack = '';
    if (female) {
      if (hasHeadscarf) {
        hairBack = `<path d="M26 42 C24 23 32 14 48 14 C64 14 72 23 70 42 C72 56 75 68 74 78 L22 78 C21 68 24 56 26 42 Z" fill="${scarfColor}" stroke="#2c241b" stroke-width="1.6"/>
          <path d="M30 48 C34 57 40 62 48 63 C56 62 62 57 66 48" fill="none" stroke="#2c241b" stroke-width="1.1" opacity="0.55"/>`;
      } else {
        hairBack = `<path d="M27 40 C26 22 34 15 48 15 C62 15 70 22 69 40 C70 54 67 66 64 74 L32 74 C29 66 26 54 27 40 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.6"/>`;
      }
    } else {
      hairBack = `<path d="M29 38 C28 22 35 15 48 15 C61 15 68 22 67 38 C67 45 65 49 63 51 L33 51 C31 49 29 45 29 38 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.6"/>`;
    }

    // Shoulders & cloak
    const furSvg = hasFurCollar
      ? `<path d="M21 71 C27 61 36 58 48 59 C60 58 69 61 75 71 C70 76 60 77 48 76 C36 77 26 76 21 71 Z" fill="#6f5a44" stroke="#2c241b" stroke-width="1.5"/>
         <path d="M26 69 Q33 65 40 69 Q48 65 56 69 Q64 65 70 69" fill="none" stroke="#3c2e20" stroke-width="1.1" opacity="0.65"/>`
      : '';
    const fibulaSvg = isLeader
      ? `<circle cx="57" cy="74" r="3.4" fill="#d3a349" stroke="#2c241b" stroke-width="1.2"/><circle cx="57" cy="74" r="1.1" fill="#f7e7bc"/>`
      : '';
    const shoulders = `
      <path d="M12 94 C14 74 26 64 48 64 C70 64 82 74 84 94 Z" fill="${cloak}" stroke="#2c241b" stroke-width="1.7"/>
      <path d="M36 65 L48 80 L60 65 L56 63 L48 66 L40 63 Z" fill="${tunic}" stroke="#2c241b" stroke-width="1.3"/>
      <path d="M48 68 L48 82" stroke="#2c241b" stroke-width="1.1" opacity="0.5"/>
      ${furSvg}${fibulaSvg}`;

    // Face & neck
    const neck = `<path d="M41 54 L41 66 C44 69 52 69 55 66 L55 54 Z" fill="${skin}" stroke="#2c241b" stroke-width="1.4"/>
      <path d="M41 56 C44 60 52 60 55 56 L55 61 C51 64 45 64 41 61 Z" fill="${skinShade}" opacity="0.45"/>`;

    const face = `
      <ellipse cx="${48 - jawW - 0.8}" cy="41" rx="2.6" ry="4.2" fill="${skin}" stroke="#2c241b" stroke-width="1.3"/>
      <ellipse cx="${48 + jawW + 0.8}" cy="41" rx="2.6" ry="4.2" fill="${skin}" stroke="#2c241b" stroke-width="1.3"/>
      <path d="M${48 - jawW} 36 C${48 - jawW} ${faceTop} 37 ${faceTop - 2} 48 ${faceTop - 2} C59 ${faceTop - 2} ${48 + jawW} ${faceTop} ${48 + jawW} 36 C${48 + jawW} 49 56 59 48 59 C40 59 ${48 - jawW} 49 ${48 - jawW} 36 Z" fill="${skin}" stroke="#2c241b" stroke-width="1.6"/>
      <path d="M${48 - jawW + 2} 44 C${48 - jawW + 3} 52 42 57 48 57.5 C51 57.5 54 55 56 52" fill="none" stroke="${skinShade}" stroke-width="2.2" opacity="0.35"/>`;

    // Facial features
    const wrinkles = isElder
      ? `<path d="M39 30 Q48 28.5 57 30" fill="none" stroke="${skinShade}" stroke-width="0.9" opacity="0.7"/>
         <path d="M37 42 L39 43.5 M59 42 L57 43.5" stroke="${skinShade}" stroke-width="0.9" opacity="0.65"/>`
      : '';
    const blush = female
      ? `<ellipse cx="38.5" cy="44.5" rx="3.4" ry="1.8" fill="#c97768" opacity="0.22"/><ellipse cx="57.5" cy="44.5" rx="3.4" ry="1.8" fill="#c97768" opacity="0.22"/>`
      : '';
    const features = `
      ${wrinkles}${blush}
      <path d="M36.5 ${35.5 - browTilt * 0.5} Q41 ${33.8 + browTilt * 0.4} 45 ${35.4 + browTilt * 0.3}" fill="none" stroke="${hairDark}" stroke-width="${female ? 1.3 : 1.7}" stroke-linecap="round"/>
      <path d="M51 ${35.4 + browTilt * 0.3} Q55 ${33.8 + browTilt * 0.4} 59.5 ${35.5 - browTilt * 0.5}" fill="none" stroke="${hairDark}" stroke-width="${female ? 1.3 : 1.7}" stroke-linecap="round"/>
      <ellipse cx="41.2" cy="39.2" rx="2.1" ry="1.6" fill="#2c241b"/>
      <ellipse cx="54.8" cy="39.2" rx="2.1" ry="1.6" fill="#2c241b"/>
      <circle cx="40.6" cy="38.7" r="0.65" fill="#faf4e6"/>
      <circle cx="54.2" cy="38.7" r="0.65" fill="#faf4e6"/>
      <path d="M48 39 L47.2 45.2 Q48.2 46.2 50 45.3" fill="none" stroke="#6b4e38" stroke-width="1.25" stroke-linecap="round"/>
      <path d="M43.2 50.6 Q48 ${50.8 + mouthSmile} 52.8 50.6" fill="none" stroke="${female ? '#8f4a40' : '#5e3c2c'}" stroke-width="1.35" stroke-linecap="round"/>`;

    // Beard (men)
    let beardSvg = '';
    if (hasBeard) {
      if (fullBeard) {
        beardSvg = `
          <path d="M33.5 44 C33.5 55 39 63 48 64 C57 63 62.5 55 62.5 44 C60 47 57 48.5 54 48 C51 47.4 45 47.4 42 48 C39 48.5 36 47 33.5 44 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.45"/>
          <path d="M41.5 48.2 Q48 46.2 54.5 48.2 Q51 50.8 48 49.6 Q45 50.8 41.5 48.2 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.15"/>
          <path d="M43.5 51.2 Q48 ${51.2 + mouthSmile * 0.5} 52.5 51.2" fill="none" stroke="#5e3c2c" stroke-width="1.1" opacity="0.7"/>`;
      } else {
        beardSvg = `
          <path d="M36 48 C37 56 42 60.5 48 61 C54 60.5 59 56 60 48 C57 52 53 53.5 48 53.5 C43 53.5 39 52 36 48 Z" fill="${hair}" opacity="0.88" stroke="#2c241b" stroke-width="1.25"/>
          <path d="M42.5 48.5 Q48 47 53.5 48.5" fill="none" stroke="${hair}" stroke-width="2" stroke-linecap="round"/>`;
      }
    }

    // Hair front / headdress
    let hairFront = '';
    if (female) {
      if (hasHeadscarf) {
        hairFront = `
          <path d="M32 33 C34 22 41 18 48 18 C55 18 62 22 64 33 C60 27 54 25 48 25 C42 25 36 27 32 33 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.2"/>
          <path d="M27 36 C28 19 36 13 48 13 C60 13 68 19 69 36 C65 25 57 20 48 20 C39 20 31 25 27 36 Z" fill="${scarfColor}" stroke="#2c241b" stroke-width="1.5"/>
          <path d="M31 24 Q48 18 65 24" fill="none" stroke="#b88533" stroke-width="1.2" opacity="0.75"/>`;
      } else {
        hairFront = `
          <path d="M31 36 C31 21 38 16 48 16 C58 16 65 21 65 36 C61 28 54 25 48 24 C42 25 35 28 31 36 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.45"/>
          <path d="M33 25 Q48 21 63 25" fill="none" stroke="#b88533" stroke-width="1.6" stroke-linecap="round"/>`;
      }
    } else {
      const part = ((h >>> 19) & 1) ? 43 : 53;
      hairFront = `
        <path d="M31 35 C31 20 38 15 48 15 C58 15 65 20 65 35 C62 27 56 24 ${part} 24 C39 24 34 28 31 35 Z" fill="${hair}" stroke="#2c241b" stroke-width="1.5"/>
        <path d="M36 23 Q48 19 60 23" fill="none" stroke="${hairDark}" stroke-width="1" opacity="0.45"/>`;
    }

    return `<svg class="camp-port-svg" viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}" cx="45%" cy="38%" r="65%">
          <stop offset="0%" stop-color="${bgGrad[0]}"/>
          <stop offset="100%" stop-color="${bgGrad[1]}"/>
        </radialGradient>
      </defs>
      <rect width="96" height="96" fill="url(#${uid})"/>
      ${hairBack}${shoulders}${neck}${face}${features}${beardSvg}${hairFront}
      <rect x="0.75" y="0.75" width="94.5" height="94.5" fill="none" stroke="rgba(44,36,27,0.14)" stroke-width="1.5"/>
    </svg>`;
  }

  /* ----- 2. Weather & season icons (clean ink SVG) ----- */
  const WEATHER_SVG = {
    clear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2.5M12 19v2.5M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2.5 12H5M19 12h2.5M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
    rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 14.5h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.7 5.5 4.2 4.2 0 0 0 6.5 14.5z"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/></svg>',
    storm: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 13.5h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.7 4.5 4.2 4.2 0 0 0 6.5 13.5z"/><path d="M13 13.5l-2.5 4.5h3l-2 4"/></svg>',
    snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5L4.2 16.5M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/></svg>',
    drought: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="11" r="4.5"/><path d="M12 3v2M5.5 5.5l1.5 1.5M18.5 5.5L17 7M3 11h2M19 11h2M4 19c3-1.5 5 1.5 8 0s5 1.5 8 0"/></svg>',
    frost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M5 7l14 10M19 7L5 17"/><circle cx="12" cy="12" r="2.2"/></svg>'
  };

  function currentSeasonIdx() {
    if (!S) return 0;
    return typeof SIM !== 'undefined' && typeof SIM.seasonOf === 'function'
      ? SIM.seasonOf(S.tick, S.climate)
      : Math.floor(((S.tick || 0) % 360) / 90);
  }

  function currentWeatherKey() {
    if (!S) return 'clear';
    const w = S.weather, s = currentSeasonIdx();
    if (w === 'storm') return 'storm';
    if (w === 'rain') return s === 0 ? 'snow' : 'rain';
    if (w === 'frost' || w === 'snow') return 'snow';
    if (w === 'drought') return 'drought';
    return s === 0 ? 'snow' : 'clear';
  }

  function currentWeatherTitle() {
    if (!S) return 'Ясно';
    const s = currentSeasonIdx();
    const m = { clear: 'Ясно', rain: s === 0 ? 'Снегопад' : 'Дождь', storm: 'Буря', drought: 'Засуха', frost: 'Мороз', snow: 'Снег' };
    return m[S.weather] || (s === 0 ? 'Зима' : 'Ясно');
  }

  /* ----- 3. Title Screen controller ----- */
  let titleSlots = [];
  let titleActive = false;
  let campWasOn = false;
  let campKey = '';
  let menuOpen = false;
  let slotsModalOpen = false;
  let campSpeed = 1; // 1 | 3 | 12 (fallback when Claude's speed controller isn't merged yet)
  const CAMP_SPEED_MS = { 1: 2000, 3: 667, 12: 167 };

  function readCampSpeed() {
    if (typeof getCampSpeed === 'function') {
      const s = +getCampSpeed();
      if (s === 1 || s === 3 || s === 12) return s;
    }
    if (typeof PACE !== 'undefined' && typeof PACE.speed === 'number' && (PACE.speed === 1 || PACE.speed === 3 || PACE.speed === 12)) {
      return PACE.speed;
    }
    if (typeof CHOICE !== 'undefined' && typeof CHOICE.speed === 'number' && (CHOICE.speed === 1 || CHOICE.speed === 3 || CHOICE.speed === 12)) {
      return CHOICE.speed;
    }
    if (typeof CHOICE !== 'undefined' && CHOICE.ff) return 12;
    return campSpeed;
  }

  function applyCampSpeed(mult) {
    if (typeof setCampSpeed === 'function') {
      setCampSpeed(mult);
      updateCampaignHud(true);
      return;
    }
    if (typeof PACE !== 'undefined' && typeof PACE.set === 'function') {
      PACE.set(mult);
      updateCampaignHud(true);
      return;
    }
    if (mult === 0) {
      if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.resetSkip) DAY_SCENE.resetSkip();
      if (typeof ffEnd === 'function') ffEnd();
      if (playing) $('play')?.click();
      else if (typeof holdTime === 'function') holdTime(true);
      updateCampaignHud(true);
      return;
    }
    const target = mult === 12 ? 12 : mult === 3 ? 3 : 1;
    campSpeed = target;
    if (typeof choiceAside === 'function') choiceAside();
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.resetSkip) DAY_SCENE.resetSkip();
    if (typeof ffEnd === 'function') ffEnd('days');
    if (typeof campDayMs !== 'undefined' && campDayMs >= 150) {
      campDayMs = CAMP_SPEED_MS[target];
    }
    if (typeof effectiveMode !== 'undefined' && effectiveMode !== 'days' && typeof speedTo === 'function') {
      speedTo('days');
    }
    if (!playing) $('play')?.click();
    else if (typeof holdTime === 'function') holdTime(false);
    updateCampaignHud(true);
  }

  function shouldShowTitleOnBoot() {
    try {
      const sp = new URL(location.href).searchParams;
      if (sp.has('seed') || sp.get('roof') === '1' || sp.has('scene') || sp.has('island') || sp.has('climate')) return false;
    } catch (e) {}
    return true;
  }

  async function refreshTitleSlots() {
    if (typeof WORLD_STORE === 'undefined' || !WORLD_STORE.supported()) {
      titleSlots = [];
      renderTitleSlotsButton();
      return;
    }
    try {
      titleSlots = await WORLD_STORE.listSlots();
    } catch (e) {
      titleSlots = [];
    }
    renderTitleSlotsButton();
  }

  function renderTitleSlotsButton() {
    const btn = $('tsContinue');
    const more = $('tsMore');
    if (more) more.hidden = !titleSlots.length;
    // one who has a life to go on with sees it as the main button; a newcomer sees the new saga
    const on = heroOn() || titleSlots.length > 0;
    btn?.classList.toggle('ts-primary', on);
    document.querySelector('#titleScreen [data-ts="new"]')?.classList.toggle('ts-primary', !on);
    const sub = $('tsContinueSub');
    if (!btn) return;
    if (heroOn()) {
      const a = heroA();
      const yr = Math.floor((S.tick || 0) / 360);
      btn.dataset.mode = 'resume';
      if (sub) sub.textContent = a ? `${a.name} · Год ${yr} (текущая партия)` : 'Вернуться в текущую партию';
    } else if (titleSlots.length) {
      const top = titleSlots[0];
      btn.dataset.mode = 'slots';
      if (sub) sub.textContent = top.title || 'Последнее сохранение';
    } else {
      btn.dataset.mode = 'file';
      if (sub) sub.textContent = 'Загрузить сохранение из файла';
    }
  }

  function openTitleScreen() {
    const el = $('titleScreen');
    if (!el) return;
    titleActive = true;
    slotsModalOpen = false;
    const panel = $('tsSlotsPanel');
    if (panel) panel.hidden = true;
    el.hidden = false;
    document.body.classList.add('title-screen');
    document.body.classList.remove('camp-setup');
    if (typeof sizeCanvas === 'function') requestAnimationFrame(sizeCanvas);
    const verEl = $('tsVer');
    if (verEl && typeof SIM !== 'undefined' && SIM.MODEL) {
      verEl.textContent = `Сто зим · модель ${SIM.MODEL.v}`;
    }
    refreshTitleSlots();
  }

  function closeTitleScreen(keepSetup) {
    const el = $('titleScreen');
    titleActive = false;
    if (el) el.hidden = true;
    document.body.classList.remove('title-screen');
    if (keepSetup) document.body.classList.add('camp-setup');
    else document.body.classList.remove('camp-setup');
    if (typeof sizeCanvas === 'function') requestAnimationFrame(sizeCanvas);
  }

  async function loadTitleSlot(id) {
    const say = t => { const sub = $('tsContinueSub'); if (sub) sub.textContent = t; };
    say('Открываю…');
    let rec = null, res = null;
    try { rec = await WORLD_STORE.loadSlot(id); res = rec && WORLD_STORE.restoreRecord(rec); } catch (e) { res = null; }
    if (!res || !res.ok) { say((res && res.error) || 'Это сохранение не открылось. Попробуйте другое.'); return; }
    closeTitleScreen(false);
    if (heroOn()) {
      document.body.classList.add('drawer-closed');
      if (typeof focusHeroYard === 'function') focusHeroYard({ force: true });
    }
    updateCampaignHud(true);
  }

  function renderTitleSlotsList() {
    const list = $('tsSlotsList');
    if (!list) return;
    if (!titleSlots.length) {
      list.innerHTML = '<p class="ts-empty">В браузере пока нет сохранённых миров.</p>';
      return;
    }
    list.innerHTML = titleSlots.slice(0, 6).map(s => {
      const dt = s.savedAt ? new Date(s.savedAt).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      return `<div class="ts-slot-row">
        <button type="button" class="ts-slot-load" data-ts-load="${esc(s.id)}">
          <b>${esc(s.title)}</b>
          <small>${s.auto ? 'сохранилось само · ' : ''}${dt}</small>
        </button>
        <button type="button" class="ts-slot-del" data-ts-del="${esc(s.id)}" title="Удалить">×</button>
      </div>`;
    }).join('');
  }

  /* ----- 4. Enrich #focus cards with portraits & clean Style V touches ----- */
  function decorateFocusCard() {
    const box = $('focus');
    if (!box || box.hidden || !S) return;
    const inCamp = document.body.classList.contains('campaign') || document.body.classList.contains('camp-setup');
    if (!inCamp) return;

    // 4a. Hero chooser cards: add watercolor portrait beside each candidate
    box.querySelectorAll('.hero-pick[data-hero-be]').forEach(btn => {
      if (btn.querySelector('.camp-pick-port')) return;
      const a = S._a && S._a.get(+btn.dataset.heroBe);
      if (!a) return;
      btn.classList.add('has-port');
      const wrap = document.createElement('div');
      wrap.className = 'camp-pick-port';
      wrap.innerHTML = portraitSvg(a, { tag: 'pick' });
      const body = document.createElement('div');
      body.className = 'camp-pick-body';
      while (btn.firstChild) body.appendChild(btn.firstChild);
      btn.appendChild(wrap);
      btn.appendChild(body);
    });
    if (document.body.classList.contains('camp-setup') && !heroOn() && box.querySelector('.hero-pick[data-hero-be]')) {
      const backBtn = box.querySelector('#go');
      if (backBtn && backBtn.textContent.trim() !== 'Назад на титульный экран') {
        backBtn.textContent = 'Назад на титульный экран';
      }
    }

    // 4b. Hero intro / death / choice cards: add hero portrait badge if hero is active
    if (heroOn() && !box.querySelector('.camp-focus-port') && !box.querySelector('.hero-pick[data-hero-be]')) {
      const a = heroA();
      const strong = box.querySelector(':scope > strong');
      if (a && strong && !box.querySelector('.start-choice')) {
        const badge = document.createElement('div');
        badge.className = 'camp-focus-port';
        badge.innerHTML = portraitSvg(a, { tag: 'foc' });
        strong.parentNode.insertBefore(badge, strong);
      }
    }
  }

  /* ----- 5. Campaign HUD rendering (4 clean Style V anchors) ----- */
  function countDraftIntents() {
    if (!S || !S.dayIntents) return 0;
    return S.dayIntents.filter(d => d.status === 'draft').length;
  }

  function heroRoleShort(a, g) {
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.heroActivityLabel) {
      const live = DAY_SCENE.heroActivityLabel();
      if (live) return live;
    }
    if (!g) return 'Одиночка';
    if (a.role === 'leader') return `Глава`;
    const hasWork = S.hero && S.hero.task && S.hero.decide; // ИВ0: the work line below says what he does; no second answer here
    if (a.role === 'retainer') return 'Дружинник';
    if (a.role === 'priest') return 'Жрец';
    const jobMap = typeof JOB !== 'undefined' ? JOB : {};
    const j = g.home && jobMap[a.job] ? jobMap[a.job] : '';
    if (j && j !== 'без дела' && !hasWork) return j[0].toUpperCase() + j.slice(1);
    return g.home ? sexW(a, 'Общинник', 'Общинница') : 'Переселенец';
  }

  function heroRoofState() { return heroRoofWords(); } // ИВ0: one truth with the hero sheet and the council

  function heroCurrentWorkShort(a, g) {
    const near = nearHere(); if (near) return near;
    if (typeof seasonParts === 'function') {
      const w = seasonParts(a);
      if (w && w.label) {
        const short = w.label.replace(/^Править:\s*/i, 'Правит: ').replace(/^Учитесь у мастера/i, 'Учится у мастера').replace(/^Работаете на общину/i, 'На общину').replace(/^Ставите свою избу/i, 'Ставит избу').replace(/^Пашете своё поле/i, 'Пашет поле').replace(/^Промысел:.*/i, 'Промысел').replace(/^Ходите на посиделки/i, 'Посиделки').replace(/^Помогаете соседям/i, 'Помогает соседям').replace(/^Ходите по дворам.*/i, 'Собирает своих');
        return { text: short, tip: w.tail ? `${w.label} — ${w.tail}` : w.label };
      }
    }
    if (!g) return a && a.guide ? { text: 'Водит путников', tip: `Стан проводника у ${a.guide.where}` } : { text: 'Живёте без деревни', tip: 'Соберите троих и поставьте свою деревню или найдите ту, где примут' };
    if (!g.home) return g.led ? { text: 'Ищете место', tip: 'Вы увели своих и ищете, где поставить деревню' } : { text: 'Ищут берег', tip: 'Община ищет место для поселения' };
    // ИВ0: the season's work is chosen and starts at dawn — say so, not «waiting for work»
    const asks = (S.hero && S.hero.asks) || [];
    const d = (S.dayIntents || []).find(x => x.status === 'draft' && x.kind === 'answer' && asks.some(q => q.id === x.args.ask && q.k === 'season'));
    const lbl = d && typeof SEASON_WORK !== 'undefined' && SEASON_WORK[d.args.opt];
    if (lbl) return { text: `С рассвета: ${lbl[0].toLowerCase()}${lbl.slice(1)}`, tip: 'Работа на сезон начнётся на рассвете' };
    return { text: 'Нет работы', tip: 'Выберите работу сезона в разделе «Ждут ответа» или откройте вкладку «Герой»' };
  }

  function activeCampaignSpeed() {
    if (typeof viewMode === 'undefined') return 'days';
    if (viewMode === 'scene' || viewMode === 'chapter') return 'scene';
    if (viewMode === 'days') return 'days';
    return 'years';
  }

  function updateCampaignHud(force) {
    const hud = $('campHud');
    if (!hud || !S) return;
    const isCamp = heroOn();
    const isFull = document.body.classList.contains('full-ui');
    const show = isCamp && !isFull && !titleActive && !document.body.classList.contains('exp') && !document.body.classList.contains('atl');

    // First-time transition into campaign: close the left drawer so ~85% of the world breathes
    if (isCamp && !campWasOn) {
      campWasOn = true;
      document.body.classList.remove('camp-setup');
      closeTitleScreen(false);
      document.body.classList.add('drawer-closed');
      // Default 1× pace (~2 s/day) when Claude's pace controller is not yet merged and tests haven't overridden dayMs
      if (typeof setCampSpeed !== 'function' && !(typeof PACE !== 'undefined' && typeof PACE.set === 'function')
        && typeof campDayMs !== 'undefined' && campDayMs === 1000) {
        campDayMs = CAMP_SPEED_MS[1];
      }
      if (typeof sizeCanvas === 'function') requestAnimationFrame(sizeCanvas);
    } else if (!isCamp && campWasOn) {
      campWasOn = false;
      document.body.classList.remove('camp-paused');
      if (typeof sizeCanvas === 'function') requestAnimationFrame(sizeCanvas);
    }

    hud.hidden = !show;
    if (!show) return;

    const a = heroA();
    if (!a) return;
    const g = a.group != null && S._g.get(a.group);
    const asks = typeof choiceWaiting === 'function' ? choiceWaiting() : [];
    const trouble = typeof heroTrouble === 'function' ? heroTrouble(a, g) : '';
    const chiefOrd = typeof chiefOrdersView === 'function' ? chiefOrdersView() : null;
    const openOrds = chiefOrd ? chiefOrd.open.length : 0;
    const drafts = countDraftIntents();
    const work = heroCurrentWorkShort(a, g);
    const roof = heroRoofState(a, g);
    const k = typeof heroKids === 'function' ? heroKids(a) : { grown: [], small: [] };
    const famCount = (a.spouse ? 1 : 0) + k.grown.length + k.small.length;
    const toast = typeof GUIDE !== 'undefined' ? (GUIDE.toast || '') : '';
    const ffOn = typeof CHOICE !== 'undefined' && !!CHOICE.ff;
    const focusOpen = !!($('focus') && !$('focus').hidden);
    const isPaused = !playing || focusOpen;
    const curMult = readCampSpeed();
    document.body.classList.toggle('camp-paused', isPaused);
    const spKey = activeCampaignSpeed();
    const wKey = currentWeatherKey();
    const yr = Math.floor(S.tick / 360);
    const sIdx = currentSeasonIdx();
    const sNames = ['Зима', 'Весна', 'Лето', 'Осень'];
    const sName = sNames[sIdx] || 'Зима';
    const clk = $('dayClock') && !$('dayClock').hidden ? $('dayClock').textContent : '';
    const is3d = typeof V3 !== 'undefined' && !!V3.on;
    const sndOn = !!$('villageSound')?.checked;
    const atYard = typeof heroViewHome === 'function' && heroViewHome();
    const drawerClosed = document.body.classList.contains('drawer-closed');
    const activeTab = document.querySelector('.ptabs [data-p].on')?.dataset.p || 'hero';
    const isRoofTask = a.htask === 'roof' || S.hero.task === 'roof' || S.hero.task?.k === 'roof';
    const heroLogs = Number.isFinite(S.hero.logs) ? S.hero.logs : 0;
    const build = roof.r && roof.r.live !== 'own' ? roof.r.build : null;
    const ownSite = build && (build.stage === 'frame' || build.stage === 'ready') ? build : null; // ИВ0: the engine's own mark (forH), not site.owner
    const showForestHint = !a.house && g && g.home && isRoofTask
      && typeof SIM.heroAim !== 'function'
      && typeof DAY_SCENE !== 'undefined' && typeof DAY_SCENE.forestHintAvailable === 'function'
      && DAY_SCENE.forestHintAvailable();
    const rival = typeof SIM.heroRival === 'function' ? SIM.heroRival(S) : null;
    const rivalAlert = rival && !rival.quiet && rival.you && rival.meet == null && (((rival.level === 'ready' || rival.level === 'near') && !rival.cool) || rival.split) ? rival : null;
    const fallInfo = typeof SIM.heroFall === 'function' ? SIM.heroFall(S) : null;
    const fallAlert = fallInfo && !fallInfo.gone && !fallInfo.nowYou ? fallInfo : null;
    const oathV = typeof oathHeroView === 'function' ? oathHeroView() : null;
    const oathOpen = oathV ? oathV.open : 0;
    const oathUrg = oathV ? oathV.given.filter(o => o.dueIn != null && o.dueIn <= 7).sort((x, y) => x.dueIn - y.dueIn)[0] : null;

    // Update 4-season SVG ring on every tick smoothly
    const cRing = $('campYearRing');
    if (cRing) {
      const prog = ((S.tick % 360) + (S.minute || 0) / 1440) / 360;
      cRing.setAttribute('stroke-dashoffset', (226.2 * (1 - prog)).toFixed(1));
    }

    const key = [
      a.id, S.hero.hungry && S.hero.hungry.st === 'on' ? S.tick : '', Math.round((a.wealth || 0) * 10), Math.round(heroLogs * 100), Math.floor(a.age), a.role, a.job, a.house, a.lodger, a.shel,
      isRoofTask, showForestHint, build ? `${build.stage}:${build.pct || 0}:${build.next ? 1 : 0}` : '',
      g ? `${g.id}:${g.name}:${g.members.length}:${!!g.home}` : '0',
      asks.map(x => x.id).join(','), trouble, openOrds, drafts,
      rivalAlert ? `${rivalAlert.ch}:${rivalAlert.level}:${rivalAlert.n}/${rivalAlert.needN}` : '',
      fallAlert ? `${fallAlert.by}:${fallAlert.now || ''}` : '',
      oathOpen, oathUrg ? `${oathUrg.id}:${oathUrg.dueIn}` : '',
      work.text, work.tip, roof.text, famCount, toast, playing, isPaused, curMult, ffOn, spKey, wKey, yr, sIdx, clk, is3d, sndOn,
      drawerClosed, activeTab, typeof HERO_UI !== 'undefined' ? HERO_UI.subtab : '', menuOpen, atYard, V3.on ? strollWaits() + SIM.strollCan(S).ok : ''
    ].join('|');

    if (typeof ECONOMY_BAR !== 'undefined' && ECONOMY_BAR.update) ECONOMY_BAR.update(force);

    if (!force && key === campKey) return;
    campKey = key;

    // 1. Top-Center Village Ribbon + Situation Medallions (CK3 style)
    const ribbon = $('campRibbon');
    if (ribbon) {
      if (g && g.home) {
        ribbon.innerHTML = `<button type="button" class="cr-banner" data-camp="village" title="Перейти к деревне и её истории · жителей: ${g.members.length}">
          <span class="cr-name">${esc(g.name)}</span><span class="cr-dot">·</span><span class="cr-pop" title="Взрослых жителей в деревне">${g.members.length}</span>
        </button>`;
      } else if (g) {
        ribbon.innerHTML = `<button type="button" class="cr-banner cr-roam" data-camp="follow" title="Община ищет место для деревни · людей: ${g.members.length}">
          <span class="cr-name">«${esc(g.name)}» в пути</span><span class="cr-dot">·</span><span class="cr-pop" title="Людей в общине">${g.members.length}</span>
        </button>`;
      } else {
        ribbon.innerHTML = `<button type="button" class="cr-banner cr-roam" data-camp="follow" title="Вы живёте сами по себе — без деревни"><span class="cr-name">Свободный путь</span></button>`;
      }
    }

    const alerts = $('campAlerts');
    if (alerts) {
      const pills = [];
      if (trouble) {
        pills.push(`<button type="button" class="ca-pill ca-danger" data-camp="tab:hero" title="${esc(trouble)}">
          <i class="ca-ico">▲</i><span>Беда</span>
        </button>`);
      }
      if (oathUrg) {
        const dTxt = oathUrg.dueIn <= 0 ? 'срок сегодня' : `ещё ${typeof oathDayWord === 'function' ? oathDayWord(oathUrg.dueIn) : oathUrg.dueIn + ' дн.'}`;
        pills.push(`<button type="button" class="ca-pill ca-oath-urg" data-oaths-open="${esc(String(oathUrg.id))}" title="${esc(oathUrg.text)} — открыть «Мои слова»">
          <i class="ca-ico">!</i><span>Слово · ${esc(dTxt)}</span>
        </button>`);
      }
      if (rivalAlert) {
        const rTxt = rivalAlert.cool ? `${rivalAlert.name} может увести людей: ${rivalAlert.n}`
          : rivalAlert.level === 'ready'
          ? `Переворот назрел: ${rivalAlert.name}`
          : `Претендент: ${rivalAlert.name} (${rivalAlert.n}/${rivalAlert.needN})`;
        pills.push(`<button type="button" class="ca-pill ca-rival" data-camp="rival:${rivalAlert.ch}" title="Показать претендента на карте и открыть его карточку">
          <i class="ca-ico">⚔</i><span>${esc(rTxt)}</span>
        </button>`);
      }
      if (fallAlert) {
        pills.push(`<button type="button" class="ca-pill ca-fall" data-camp="tab:hero" title="Судьба ваших построек и верных после потери власти">
          <i class="ca-ico">⚑</i><span>После власти · правит ${esc(fallAlert.now || fallAlert.by)}</span>
        </button>`);
      }
      // ИВ2: «Тлеющие угли» are not shown in the campaign by themselves; a threat comes in «Моё дело» with a deed against it
      if (showForestHint) {
        pills.push(`<button type="button" class="ca-pill ca-forest" data-camp="pickforest" title="Показать ближайший разрешённый лес, чтобы указать лесосеку на карте">
          <i class="ca-ico"><svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" style="fill:currentColor"><path d="M8 1.5L3.5 8h2.2L2.8 12.5h4.2V15h2v-2.5h4.2L10.3 8h2.2z"/></svg></i><span>Выбрать лес на карте</span>
        </button>`);
      }
      if (pills.length > 2) pills.length = 2; // review 8: the first two; the rest stand in the hero's drawer
      if (toast) pills.push(`<div class="ca-toast">✓ ${esc(toast)}</div>`);
      alerts.innerHTML = pills.join('');
    }

    // 2. Top-Right Date, Weather & Compact Menu
    const clockEl = $('campTopRight');
    if (clockEl) {
      const dateTip = isPaused
        ? `${currentWeatherTitle()} · Время на паузе — дни не идут`
        : `${currentWeatherTitle()} · Время идёт (${curMult}×)`;
      clockEl.innerHTML = `
        <div class="ctr-date${isPaused ? ' is-paused' : ''}" title="${esc(dateTip)}">
          ${isPaused ? '<span class="ctr-pause" aria-label="Пауза" title="Время остановлено — дни не идут">⏸</span>' : ''}
          <span class="ctr-w" title="Погода: ${esc(currentWeatherTitle())}">${WEATHER_SVG[wKey] || WEATHER_SVG.clear}</span>
          <span class="ctr-txt"><b>Год ${yr}</b> · ${esc(sName)}${clk ? ` <small>${esc(clk)}</small>` : ''}</span>
        </div>
        <div class="ctr-tools">
          <button type="button" class="ctr-btn ctr-eye" data-camp="eye" title="${atYard ? 'Показать весь остров (клавиша M)' : 'Вернуться к своему двору (клавиша C)'}">
            <svg viewBox="0 0 24 24" aria-hidden="true">${atYard ? '<path d="M3 17c2-1.6 4-1.6 6 0s4 1.6 6 0 4-1.6 6 0"/><path d="M5 13l4-6 3 4 2-2 4 4"/>' : '<path d="M4 11l8-6 8 6M6 10v9h12v-9M10 19v-5h4v5"/>'}</svg>
            <span>${atYard ? 'Остров' : 'Двор'}</span>
          </button>
          <button type="button" class="ctr-btn" data-camp="toggle3d" title="Переключить вид 2D / 3D">${is3d ? '3D' : '2D'}</button>
          <button type="button" class="ctr-btn${sndOn ? ' on' : ''}" data-camp="sound" title="Звуки деревни и природы">
            <svg viewBox="0 0 24 24" aria-hidden="true">${sndOn
              ? '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>'
              : '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'}</svg>
          </button>
          <button type="button" class="ctr-btn${menuOpen ? ' on' : ''}" data-camp="menu" aria-expanded="${menuOpen}" title="Меню и сохранения">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
          </button>
        </div>
        <div class="ctr-menu" id="campMenu" ${menuOpen ? '' : 'hidden'}>
          <button type="button" data-camp="save">Сохранить в браузере</button>
          <button type="button" data-camp="savefile">Сохранить в файл…</button>
          <button type="button" data-camp="loadfile">Загрузить из файла…</button>
          <hr>
          <button type="button" data-camp="island">Показать весь остров</button>
          <button type="button" data-camp="clean">Чистый вид (H)</button>
          <hr>
          <button type="button" data-camp="title">На титульный экран</button>
        </div>`;
    }

    // 3. Bottom-Left Hero Anchor Card («Вы» — concept-v2/01-explore-clean.jpg)
    const heroCard = $('campHeroCard');
    if (heroCard) {
      const pot = typeof hungryMe === 'function' ? hungryMe() : null; // «Голодная зима» (49-hungry)
      const grainLow = pot ? pot.warn : (a.wealth || 0) < 3;
      const grainTxt = pot ? pot.txt : typeof measW === 'function' ? measW(a.wealth) : `${Math.round(a.wealth || 0)} мер`;
      const grainTip = pot ? pot.tip : `${grainLow ? 'Запас мал. ' : ''}Ваше зерно: им вы едите и платите. 1 мера кормит одного взрослого месяц — вам этого запаса: ${foodFor(a.wealth)}.`;
      const famTxt = a.spouse
        ? (k.grown.length + k.small.length ? `Семья · ${1 + famCount}` : sexW(a, 'Женат', 'Замужем'))
        : (k.grown.length + k.small.length ? `Детей · ${k.grown.length + k.small.length}` : sexW(a, 'Один', 'Одна'));
      const portHtml = portraitSvg(a, { tag: 'hud' });
      const heroSub = typeof HERO_UI !== 'undefined' ? HERO_UI.subtab : 'yard';
      const openHero = !drawerClosed && activeTab === 'hero' && heroSub !== 'power';
      const openWords = !drawerClosed && activeTab === 'hero' && heroSub === 'power';
      const openChron = !drawerClosed && activeTab === 'chron';
      const openFates = !drawerClosed && activeTab === 'fates';

      let roofProgHtml = '';
      if (build) { // ИВ0: timber → enough timber → the frame, the same words as the hero sheet
        const pct = build.stage === 'ready' ? 100 : build.stage === 'frame' ? build.pct : Math.max(build.logs > 0 ? 5 : 0, Math.min(100, Math.round((build.logs / Math.max(1, build.need)) * 100)));
        roofProgHtml = `<button type="button" class="chc-roof" data-camp="logpile" title="${build.stage === 'frame' || build.stage === 'ready' ? 'Показать стройку вашей избы на карте' : 'Показать ваши сложенные брёвна у двора'}">
            <span class="chc-roof-lbl">${esc(heroBuildLine(build))}</span>
            <span class="chc-roof-bar"><i style="width:${pct}%"></i></span>
          </button>`;
      }

      hud.classList.toggle('has-roof', !!roofProgHtml);
      hud.classList.remove('has-intents');
      const heroNoteCount = drafts + openOrds;
      const heroBtnTip = [
        'Мой герой: работа, семья, приказы и права',
        drafts > 0 ? `на рассвет записано: ${drafts}` : '',
        openOrds > 0 ? `приказов главы: ${openOrds}` : ''
      ].filter(Boolean).join(' · ');
      heroCard.innerHTML = `
        <div class="chc-body">
          <button type="button" class="chc-port" data-camp="follow" title="Перейти камерой к двору героя (C)">${portHtml}<span class="chc-you">Вы</span></button>
          <div class="chc-info">
            <div class="chc-head">
              <strong class="chc-name">${esc(a.name)}</strong>
              <span class="chc-sub">${esc(heroRoleShort(a, g))}, ${typeof yearsW === 'function' ? esc(yearsW(a.age)) : Math.floor(a.age) + ' л.'}</span>
            </div>
            <div class="chc-res">
              <span class="chc-r${grainLow ? ' warn' : ''}" title="${esc(grainTip)}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zm0-4c3 0 5-2 5-5-3 0-5 2-5 5zm0 8c-3 0-5-2-5-5 3 0 5 2 5 5zm0-2c3 0 5-2 5-5-3 0-5 2-5 5z"/></svg>${esc(grainTxt)}<small class="chc-food">${esc(pot ? pot.small : foodFor(a.wealth))}</small>
              </span>
              <span class="chc-r${roof.warn ? ' warn' : ''}" title="${esc(roof.tip)}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7M5 10v10h14V10"/></svg>${esc(roof.text)}
              </span>
              <span class="chc-r" title="Семья и наследники: после смерти героя вы продолжите род за взрослым ребёнком">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9.5" r="2.2"/><path d="M16 14.2c2.5.4 4.5 2.5 4.5 5.3"/></svg>${esc(famTxt)}
              </span>
            </div>
            ${roofProgHtml}
            <div class="chc-foot">
              ${S.hero.task && S.hero.decide
                ? `<button type="button" class="chc-now is-act" data-change-work title="${esc(work.tip)}"><em>${pendingWork() ? 'На завтра' : 'Работа сезона'}:</em> <span>${esc(work.text)}</span><b>${pendingWork() ? 'ждёт' : 'сменить'}</b></button>`
                : `<button type="button" class="chc-now" data-camp="tab:hero" title="${esc(work.tip)}"><em>Работа сезона:</em> <span>${esc(work.text)}</span></button>` }
              <div class="chc-btns">
                <button type="button" class="chc-ico${openHero ? ' on' : ''}" data-camp="tab:hero" title="${esc(heroBtnTip)}">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5"/><path d="M5 20.5c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg>
                  <span>Герой</span>
                  ${heroNoteCount > 0 ? `<em class="chc-badge">${heroNoteCount}</em>` : ''}
                </button>
                <button type="button" class="chc-ico${openWords ? ' on' : ''}${oathUrg ? ' has-urg' : ''}" data-oaths-open="" title="Власть, слова и обещания${oathOpen ? ` (${oathOpen} в силе)` : ''}">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.1 2.2 3-.4.8 2.9 2.7 1.3-.9 2.9 1.6 2.5-2.3 1.9.1 3-3 .4-1.6 2.5-2.5-1.6-2.5 1.6-1.6-2.5-3-.4.1-3L2.7 14.4l1.6-2.5-.9-2.9 2.7-1.3.8-2.9 3 .4z"/><circle cx="12" cy="12" r="3.5"/></svg>
                  <span>Слова</span>
                  ${oathOpen ? `<em class="chc-badge${oathUrg ? ' is-urg' : ''}">${oathOpen}</em>` : ''}
                </button>
                <button type="button" class="chc-ico${openChron ? ' on' : ''}" data-camp="tab:chron" title="Летопись (только то, что дошло до вас)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h4"/></svg>
                  <span>Летопись</span>
                </button>
                <button type="button" class="chc-ico${openFates ? ' on' : ''}" data-camp="tab:fates" title="Люди и судьбы острова">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3.5 20c0-3.2 2.5-5.8 5.5-5.8s5.5 2.6 5.5 5.8M15 14.5c2.8.4 5 2.6 5 5.5"/></svg>
                  <span>Люди</span>
                </button>
              </div>
            </div>
          </div>
        </div>`;
    }

    // 4. Bottom-Right Live 4-Button Time Dock (Council #1 — Q1): ⏸ Пауза · ▶ 1× · ▶▶ 3× · ▶▶▶ 12×
    const timeDock = $('campTimeDock');
    if (timeDock) {
      const m1 = !isPaused && curMult === 1;
      const m3 = !isPaused && curMult === 3;
      const m12 = !isPaused && curMult === 12;
      const out = typeof SIM.strollCan === 'function' && V3.on && SIM.strollCan(S).ok;
      timeDock.innerHTML = `
        ${out ? `<button type="button" class="ctd-walk" data-stroll title="Пройти по деревне самому: подойти к людям, поговорить, помочь (V)"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4.5" r="2"/><path d="M12 8l-3 5 4 3 1 5M12 8l4 3 3 1M9 13l-3 7M9 9L6 11"/></svg><span>${g && g.home ? 'Выйти в деревню' : 'Выйти к своим'}${strollWaits() ? `<small>Ждут: ${esc(strollWaits())}</small>` : ''}</span></button>` : ''}
        <div class="ctd-panel ctd-four${isPaused ? ' is-paused' : ''}">
          <span class="ctd-season${isPaused ? ' is-paused' : ''}" title="${isPaused ? 'Время на паузе — дни не идут' : `Текущий сезон и год (${curMult}×)`}">${isPaused ? '<i class="ctd-pbadge" aria-hidden="true">⏸</i> ' : ''}${esc(sName)}, г. ${yr}</span>
          <div class="ctd-acts" role="group" aria-label="Пульт времени">
            <button type="button" class="ctd-btn ctd-pause${isPaused ? ' on' : ''}" data-camp="pause" data-pace="0" aria-pressed="${isPaused}" title="Остановить время (Пробел). Дни стоят, мир мягко дышит">⏸ Пауза</button>
            <button type="button" class="ctd-btn ctd-spd${m1 ? ' on' : ''}" data-camp="go" data-pace="1" aria-pressed="${m1}" title="Живой ход: около 2 секунд на день (Пробел)">▶ 1×</button>
            <button type="button" class="ctd-btn ctd-spd${m3 ? ' on' : ''}" data-camp="pace:3" data-pace="3" aria-pressed="${m3}" title="Рабочий ход: около 1,5 дня в секунду">▶▶ 3×</button>
            <button type="button" class="ctd-btn ctd-spd${m12 ? ' on' : ''}" data-camp="pace:12" data-pace="12" aria-pressed="${m12}" title="Тихие недели: около 6 дней в секунду. Остановится перед важным сроком">▶▶▶ 12×</button>
          </div>
        </div>`;
      // Guard against legacy 49-pace.js interval overwriting «▶ 1×» with «Идти» while keeping data-camp="go" compatible
      const goBtn = timeDock.querySelector('[data-camp="go"]');
      if (goBtn) {
        const desc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
        if (desc && desc.get && desc.set) {
          Object.defineProperty(goBtn, 'textContent', {
            configurable: true,
            get() { return desc.get.call(this); },
            set(v) { if (v === 'Идти' || v === 'Идти ▸▸') return; desc.set.call(this, v); }
          });
        }
      }
    }

    // Keep drawer quick-tabs in sync when in campaign
    syncDrawerCampTabs(activeTab);
  }

  function syncDrawerCampTabs(activeTab) {
    const dt = document.querySelector('.drawer-top');
    if (!dt) return;
    let strip = $('campDrawerTabs');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = 'campDrawerTabs';
      strip.className = 'camp-dtabs';
      strip.innerHTML = [
        ['hero', 'Герой'],
        ['chron', 'Летопись'],
        ['fates', 'Судьбы'],
        ['lore', 'Предания']
      ].map(([p, lbl]) => `<button type="button" data-camp="dtab:${p}">${lbl}</button>`).join('');
      const closeBtn = $('drawerClose');
      if (closeBtn) dt.insertBefore(strip, closeBtn);
      else dt.appendChild(strip);
    }
    strip.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', b.dataset.camp === `dtab:${activeTab}`);
    });
  }

  /* ----- 6. Event handlers ----- */
  function closeRaiseIfOpen() {
    if (typeof RAISE_UI !== 'undefined' && (RAISE_UI.open || RAISE_UI.k) && typeof raiseOpen === 'function') {
      raiseOpen(false);
    }
  }

  function openDrawerTab(pane, toggleIfOpen) {
    const btn = document.querySelector(`.ptabs [data-p="${pane}"]`);
    if (!btn) return;
    closeRaiseIfOpen();
    const isClosed = document.body.classList.contains('drawer-closed');
    const isSame = btn.classList.contains('on');
    const wasWords = pane === 'hero' && typeof HERO_UI !== 'undefined' && HERO_UI.subtab === 'power';
    if (toggleIfOpen && !isClosed && isSame && !wasWords) {
      document.body.classList.add('drawer-closed');
    } else {
      if (pane === 'hero' && wasWords && typeof HERO_UI !== 'undefined') HERO_UI.subtab = 'yard';
      if (isClosed) btn.click();
      else if (!isSame) btn.click();
      else document.body.classList.remove('drawer-closed');
      if (pane === 'hero' && typeof heroRender === 'function') heroRender(true);
    }
    updateCampaignHud(true);
  }

  async function quickSaveBrowser() {
    if (typeof WORLD_STORE === 'undefined' || !WORLD_STORE.supported()) return;
    try {
      const slotId = `slot-${S.seed}-${Date.now()}`;
      const meta = await WORLD_STORE.saveSlot(slotId);
      WORLD_STORE.refreshPanel();
      if (typeof GUIDE !== 'undefined') {
        GUIDE.toast = `Мир сохранён (${Math.max(1, Math.round((meta.bytes || 0) / 1024))} КБ)`;
        GUIDE.toastAt = S.tick;
      }
      updateCampaignHud(true);
    } catch (e) {
      if (typeof GUIDE !== 'undefined') { GUIDE.toast = 'Не удалось сохранить'; GUIDE.toastAt = S.tick; }
      updateCampaignHud(true);
    }
  }

  function bindEvents() {
    // Title screen buttons
    document.addEventListener('click', async ev => {
      const tsBtn = ev.target.closest && ev.target.closest('[data-ts]');
      if (tsBtn) {
        const act = tsBtn.dataset.ts;
        if (act === 'new') {
          if (heroOn() && typeof startIsland === 'function') {
            world(randomSeed());
            campWasOn = false;
          }
          closeTitleScreen(true);
          introOpen = false;
          if (typeof islandCamera === 'function') islandCamera();
          if (typeof heroChooser === 'function') heroChooser();
          else if (typeof openHeroPane === 'function') openHeroPane();
          return;
        }
        if (act === 'continue') {
          if (tsBtn.dataset.mode === 'resume' && heroOn()) {
            closeTitleScreen(false);
            updateCampaignHud(true);
            return;
          }
          if (tsBtn.dataset.mode === 'slots' && titleSlots.length) {
            await loadTitleSlot(titleSlots[0].id); // «Продолжить» goes on with the latest life at once
          } else {
            const inp = $('loadFileInput');
            if (inp) { inp.value = ''; inp.click(); }
          }
          return;
        }
        if (act === 'slots') {
          const panel = $('tsSlotsPanel');
          if (panel) {
            slotsModalOpen = !slotsModalOpen;
            panel.hidden = !slotsModalOpen;
            if (slotsModalOpen) renderTitleSlotsList();
          }
          return;
        }
        if (act === 'loadfile') {
          const inp = $('loadFileInput');
          if (inp) { inp.value = ''; inp.click(); }
          return;
        }
        if (act === 'roof') {
          closeTitleScreen(true);
          if (typeof startFirstRoof === 'function') startFirstRoof();
          return;
        }
        if (act === 'winter') { closeTitleScreen(false); if (typeof startWinter === 'function') startWinter(); return; }
        if (act === 'roha') {
          closeTitleScreen(false);
          if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.openRohaScene) DAY_SCENE.openRohaScene();
          return;
        }
        if (act === 'observe') {
          closeTitleScreen(false);
          const go = $('go');
          if (go && introOpen) go.click();
          else {
            introOpen = false;
            if ($('focus')) $('focus').hidden = true;
            if (typeof islandCamera === 'function') islandCamera();
            lastStop = performance.now(); playing = true; syncPlay();
          }
          return;
        }
        if (act === 'closeSlots') {
          slotsModalOpen = false;
          const panel = $('tsSlotsPanel');
          if (panel) panel.hidden = true;
          return;
        }
      }

      // Slot load / delete inside title screen
      const loadId = ev.target.closest && ev.target.closest('[data-ts-load]')?.dataset.tsLoad;
      if (loadId && typeof WORLD_STORE !== 'undefined') {
        await loadTitleSlot(loadId);
        return;
      }
      const delId = ev.target.closest && ev.target.closest('[data-ts-del]')?.dataset.tsDel;
      if (delId && typeof WORLD_STORE !== 'undefined') {
        await WORLD_STORE.deleteSlot(delId);
        await refreshTitleSlots();
        renderTitleSlotsList();
        return;
      }

      // Campaign HUD actions
      const cb = ev.target.closest && ev.target.closest('[data-camp]');
      if (cb && S) {
        const act = cb.dataset.camp;
        if (act !== 'menu' && menuOpen) menuOpen = false;

        if (act.startsWith('rival:')) {
          const rid = +act.slice(6);
          const ra = S._a && S._a.get(rid);
          if (ra) {
            if (typeof startPersonFollow === 'function') startPersonFollow(rid);
            else { sel = rid; if (typeof card === 'function') card(); }
            if (typeof openDrawer === 'function') openDrawer('card');
          }
          return;
        }
        if (act === 'pause') {
          applyCampSpeed(0);
          return;
        }
        if (act === 'go' || act === 'pace:1') {
          applyCampSpeed(1);
          return;
        }
        if (act === 'pace:3') {
          applyCampSpeed(3);
          return;
        }
        if (act === 'pace:12') {
          applyCampSpeed(12);
          return;
        }
        if (act === 'play') {
          if (typeof ffEnd === 'function') ffEnd();
          if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.resetSkip) DAY_SCENE.resetSkip();
          $('play')?.click();
          updateCampaignHud(true);
          return;
        }
        if (act === 'ff') {
          if (typeof choiceAside === 'function') choiceAside();
          if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.resetSkip) DAY_SCENE.resetSkip();
          if (typeof CHOICE !== 'undefined' && CHOICE.ff) {
            ffEnd(); holdTime(true);
            playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
          } else if (typeof fastForward === 'function') {
            fastForward();
          }
          updateCampaignHud(true);
          return;
        }
        if (act.startsWith('speed:')) {
          const mode = act.slice(6);
          if (typeof ffEnd === 'function') ffEnd();
          if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.resetSkip) DAY_SCENE.resetSkip();
          if (mode === 'scene' && S && (S.minute || 0) < 360) {
            const rise = typeof SIM !== 'undefined' && typeof SIM.daylightHours === 'function'
              ? Math.round(SIM.daylightHours(S.tick).sunrise * 60)
              : 360;
            S.minute = Math.min(9 * 60, Math.max(420, rise + 90));
            if (typeof refreshDailyPlan === 'function') refreshDailyPlan();
          }
          if (typeof speedTo === 'function') speedTo(mode);
          updateCampaignHud(true);
          return;
        }
        if (act === 'follow') {
          const a = heroA();
          if (a) {
            if (typeof focusHeroYard === 'function') focusHeroYard({ force: true });
            else if (typeof startPersonFollow === 'function') startPersonFollow(a.id);
          }
          return;
        }
        if (act === 'village') {
          const a = heroA(), g = a && a.group != null && S._g.get(a.group);
          if (g && g.home) {
            if (V3.on && typeof fly3D === 'function') fly3D(g.home.x, g.home.y);
            if (typeof openVillageHistory === 'function') openVillageHistory(g.id);
          }
          return;
        }
        if (act === 'embers') {
          $('indEmbersBtn')?.click();
          return;
        }
        if (act === 'pickforest') {
          closeRaiseIfOpen();
          if (typeof DAY_SCENE !== 'undefined' && typeof DAY_SCENE.pickNearestForest === 'function') {
            DAY_SCENE.pickNearestForest();
            updateCampaignHud(true);
          }
          return;
        }
        if (act === 'logpile') {
          const a = heroA(), g = a && a.group != null && S._g.get(a.group);
          const rb = typeof SIM.heroRoof === 'function' ? SIM.heroRoof(S) : null, ownSite = rb && rb.build && (rb.build.stage === 'frame' || rb.build.stage === 'ready') ? rb.build : null; // ИВ0
          const pos = ownSite
            ? { x: ownSite.x, y: ownSite.y }
            : (typeof DAY_SCENE !== 'undefined' && typeof DAY_SCENE.heroLogPilePos === 'function' ? DAY_SCENE.heroLogPilePos(S) : null);
          if (pos) {
            if (typeof stopPersonFollow === 'function') stopPersonFollow();
            if (typeof V3 !== 'undefined' && V3.on && typeof fly3D === 'function') {
              fly3D(pos.x, pos.y, false, 95);
            } else if (typeof vt !== 'undefined') {
              vt = { x: pos.x, y: pos.y, z: 3.2 };
            }
          }
          return;
        }
        if (act.startsWith('tab:')) {
          openDrawerTab(act.slice(4), true);
          return;
        }
        if (act.startsWith('dtab:')) {
          openDrawerTab(act.slice(5), false);
          return;
        }
        if (act === 'eye') { toggleHeroView(); updateCampaignHud(true); return; }
        if (act === 'toggle3d') {
          if (typeof V3 !== 'undefined' && V3.on) $('v2d')?.click();
          else $('v3d')?.click();
          updateCampaignHud(true);
          return;
        }
        if (act === 'sound') {
          const s = $('villageSound');
          if (s) { s.checked = !s.checked; s.dispatchEvent(new Event('change', { bubbles: true })); }
          updateCampaignHud(true);
          return;
        }
        if (act === 'menu') {
          ev.stopPropagation();
          menuOpen = !menuOpen;
          updateCampaignHud(true);
          return;
        }
        if (act === 'save') { quickSaveBrowser(); return; }
        if (act === 'savefile') { $('saveFileBtn')?.click(); return; }
        if (act === 'loadfile') { $('loadFileBtn')?.click(); return; }
        if (act === 'island') { $('camIsland')?.click(); return; }
        if (act === 'clean') { $('cleanBtn')?.click(); return; }
        if (act === 'fullui') { document.body.classList.toggle('full-ui'); if (typeof heroRender === 'function') heroRender(true); updateCampaignHud(true); return; }
        if (act === 'title') {
          if (typeof HERO_UI !== 'undefined') HERO_UI.deathOpen = null; // leaving for the title: the heir screen does not come back over it
          playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
          if ($('focus')) $('focus').hidden = true;
          openTitleScreen();
          return;
        }
      }

      // Close camp menu when clicking outside
      if (menuOpen && (!ev.target.closest || !ev.target.closest('#campTopRight'))) {
        menuOpen = false;
        updateCampaignHud(true);
      }
    });

    // If external code/test clicks #go or dismisses #focus while title screen is active, release title screen cleanly
    document.addEventListener('click', ev => {
      const go = ev.target.closest && ev.target.closest('#go');
      if (!go) return;
      if (titleActive) closeTitleScreen(false);
      else if (document.body.classList.contains('camp-setup') && !heroOn()) {
        // User opened Hero Chooser from Title Screen and clicked Back: return to Title Screen, never old dark observer UI
        ev.preventDefault();
        ev.stopPropagation();
        const box = $('focus');
        if (box) box.hidden = true;
        playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
        openTitleScreen();
      }
    }, true);

    // If a file is loaded while on the title screen, close title screen once S restores
    const fileInput = $('loadFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', () => {
        setTimeout(() => {
          if (titleActive && !introOpen) {
            closeTitleScreen(false);
            updateCampaignHud(true);
          }
        }, 350);
      });
    }

    // Ensure no two overlays stay open: entering stroll, picking forest, or opening oaths collapses «Строить»
    document.addEventListener('click', ev => {
      const ov = ev.target.closest && ev.target.closest('[data-stroll],[data-oaths-open],[data-camp="pickforest"]');
      if (ov) closeRaiseIfOpen();
    }, true);

    // Watch #focus changes to decorate hero chooser / campaign cards & sync setup state
    const box = $('focus');
    if (box) {
      new MutationObserver(() => {
        if (titleActive && !introOpen && !box.hidden) {
          closeTitleScreen(false);
        }
        if (!box.hidden) {
          closeRaiseIfOpen();
          decorateFocusCard();
        }
        else if (document.body.classList.contains('camp-setup') && !heroOn()) {
          document.body.classList.remove('camp-setup');
        }
        updateCampaignHud(false);
      }).observe(box, { attributes: true, childList: true, attributeFilter: ['hidden'] });
    }

    document.addEventListener('keydown', ev => {
      if (ev.key === ' ' && !ev.repeat) setTimeout(() => updateCampaignHud(false), 0);
    }, true);

    // Periodic lightweight sync with world state (350ms, matching ui() cadence)
    setInterval(() => {
      updateCampaignHud(false);
    }, 300);
  }

  function init() {
    bindEvents();
    // Wait a microtask after start() runs intro() so introOpen is set accurately
    setTimeout(() => {
      if (introOpen && shouldShowTitleOnBoot() && !heroOn()) {
        openTitleScreen();
      }
      updateCampaignHud(true);
    }, 60);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  return { portraitSvg, portraitLook, openTitleScreen, closeTitleScreen, update: updateCampaignHud };
})();
