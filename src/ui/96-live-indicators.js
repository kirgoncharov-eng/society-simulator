/* ---------- И3: Live indicators read purely from S — Era, Society Compass & Smoldering Embers ---------- */
// Pure observer layer: reads S and RC without mutating S or calling rnd(S). No invented percentages.
(() => {
  const STAGE_RANK = { hot: 3, warm: 2, low: 1 };
  const STAGE_LABEL = { hot: 'на грани', warm: 'разгорается', low: 'тлеет' };
  const STAGE_CLS = { hot: 'st-hot', warm: 'st-warm', low: 'st-low' };
  const POP_TITLES = { era: 'Эпоха острова', compass: 'Компас уклада', embers: 'Тлеющие угли' };

  let openKind = null; // 'era' | 'compass' | 'embers' | null
  let emberTab = 'now'; // 'now' | 'done'
  let compassHits = [];
  let indKey = '';

  // Pure UI observation log of embers per world seed (for «вспыхнуло / угасло» outcomes)
  let trackSeed = null, trackTick = -1;
  let activeTracked = new Map(); // id -> ember snapshot
  let outcomes = []; // [{ id, title, where, outcome: 'flared'|'faded', why, t, evId, x, y, aId, gId }]

  function resetTrack(seed) {
    trackSeed = seed; trackTick = -1;
    activeTracked = new Map();
    outcomes = [];
  }

  function focusWorldPoint(x, y, z, aId, gId) {
    if (x != null && y != null) {
      const zz = Math.max(z || 2.1, 1.8);
      vt = { x, y, z: zz };
      if (!V3.on && $('camZoom')) $('camZoom').value = Math.round(100 * Math.log(zz) / Math.log(5));
      if (typeof fly3D === 'function' && V3.on) fly3D(x, y);
    }
    if (aId && S._a.has(aId)) {
      sel = aId; follow = false; followVillage = null; directed = null;
      card();
    } else if (gId && S._g.has(gId)) {
      const g = S._g.get(gId);
      if (g && g.leader && S._a.has(g.leader)) {
        sel = g.leader; follow = false; followVillage = null; directed = null;
        card();
      }
    }
    closePop();
  }

  /* ----- 1. Era computation strictly mirroring engine era(S) in 63-yearly.js ----- */
  function formingEra(W0) {
    const st = W0.stats || {}, p = W0.eraStats || {}, evc = W0.evc || {}, pe = W0.eraEvc || {};
    const nG = Math.max(1, (W0.groups || []).length / 7);
    const d = k => ((st[k] || 0) - (p[k] || 0)) / nG;
    const c = ty => (evc[ty] || 0) - (pe[ty] || 0);
    const t0 = Math.floor(W0.tick / 3600) * 3600;
    const raw = k => Math.max(0, (st[k] || 0) - (p[k] || 0));
    const list = [
      {
        name: 'Эпоха войн',
        score: d('wars') * 3 + d('conquests') * 4 + d('revolts') * 3 + d('raids'),
        why: [raw('wars') ? `походов: ${raw('wars')}` : '', raw('conquests') ? `завоеваний: ${raw('conquests')}` : '', raw('revolts') ? `восстаний: ${raw('revolts')}` : '', raw('raids') ? `набегов: ${raw('raids')}` : ''].filter(Boolean).join(', ')
      },
      {
        name: 'Эпоха торговли',
        score: d('trades') / 10 + c('route') * 1.2,
        why: [raw('trades') ? `сделок: ${raw('trades')}` : '', c('route') ? `новых путей: ${c('route')}` : ''].filter(Boolean).join(', ')
      },
      {
        name: 'Мор',
        score: c('plague') * 5,
        why: c('plague') ? `вспышек мора: ${c('plague')}` : ''
      },
      {
        name: 'Смута',
        score: d('coups') * 2 + d('schisms') * 1.2 + c('crisis') * 2 / nG,
        why: [raw('coups') ? `переворотов: ${raw('coups')}` : '', raw('schisms') ? `расколов: ${raw('schisms')}` : '', c('crisis') ? `кризисов: ${c('crisis')}` : ''].filter(Boolean).join(', ')
      },
      {
        name: 'Время строителей',
        score: Math.min(14, (c('settle') + c('tech') + c('milestone') * 0.3) / nG) * (t0 === 0 ? 1.5 : 0.8),
        why: [c('settle') ? `новых поселений: ${c('settle')}` : '', c('tech') ? `открытий и ремёсел: ${c('tech')}` : ''].filter(Boolean).join(', ')
      },
      {
        name: 'Время веры и законов',
        score: (c('faith') * 3 + c('law') * 3) / Math.sqrt(nG),
        why: [c('faith') ? `событий веры: ${c('faith')}` : '', c('law') ? `законов и обычаев: ${c('law')}` : ''].filter(Boolean).join(', ')
      },
      {
        name: 'Голодные годы',
        score: c('famine') * 3 / nG,
        why: c('famine') ? `голодных зим: ${c('famine')}` : ''
      }
    ].sort((a, b) => b.score - a.score);
    const top = list[0], second = list[1];
    const name = top.score >= 3 ? top.name : 'Тихие годы';
    const y0 = Math.floor(t0 / 360), yNow = Math.floor(W0.tick / 360);
    return { name, top, second, y0, yEnd: y0 + 9, remY: Math.max(1, y0 + 10 - yNow) };
  }

  function pastEras(W0) {
    const byId = new Map(), now = clockNow();
    for (const e of W0.events || []) if (e && e.type === 'era' && SIM.eventTime(e) <= now) byId.set(e.id, e);
    for (const e of Object.values(W0.evArch || {})) if (e && e.type === 'era' && SIM.eventTime(e) <= now) byId.set(e.id, e);
    return [...byId.values()].sort((a, b) => SIM.eventTime(b) - SIM.eventTime(a) || b.id - a.id);
  }

  function eraShortTitle(e) {
    if (!e || !e.text) return '';
    const m = e.text.match(/:\s*(.+)$/);
    if (!m) return e.text;
    const s = m[1].trim();
    return s[0].toUpperCase() + s.slice(1);
  }

  /* ----- 2. Smoldering embers scanner strictly from S ----- */
  function scanEmbers(W0) {
    const out = [];
    const activeWarPairs = new Set();
    for (const w of W0.wars || []) activeWarPairs.add(SIM.key(w.att, w.def));

    // A. Brewing war / border enmity
    for (const [kStr, h] of Object.entries(W0.hostility || {})) {
      if (h < 0.36 || activeWarPairs.has(kStr)) continue;
      const [id1, id2] = kStr.split('|').map(Number);
      const A = W0._g.get(id1), B = W0._g.get(id2);
      if (!A || !B || A.dead || B.dead || !A.home || !B.home) continue;
      const stage = h >= 0.72 ? 'hot' : h >= 0.52 ? 'warm' : 'low';
      const des = (A.mem || []).find(m => m.other === B.id && /осквернение/.test(m.what || '')) ||
                  (B.mem || []).find(m => m.other === A.id && /осквернение/.test(m.what || ''));
      const diffFaith = A.faith && B.faith && A.faith !== B.faith;
      const whyParts = [SIM.hostWord ? SIM.hostWord(h) : 'враждуют'];
      if (des) whyParts.push('помнят осквернение святыни');
      else if (diffFaith) whyParts.push('разные веры');
      out.push({
        id: `war:${kStr}`, kind: 'war', stage, score: h * 10 + (des ? 2 : 0),
        title: stage === 'hot' ? `На грани войны: «${A.name}» и «${B.name}»` : `Вражда между «${A.name}» и «${B.name}»`,
        where: `«${A.name}» ↔ «${B.name}»`,
        why: whyParts.join('; '),
        x: (A.home.x + B.home.x) * 0.5, y: (A.home.y + B.home.y) * 0.5, z: 1.7,
        gs: [A.id, B.id], who: [A.leader, B.leader].filter(Boolean), aId: A.leader, gId: A.id,
        matchTypes: ['war', 'battle', 'conquest', 'raid', 'conflict']
      });
    }

    // B. Village-level crises: revolt/coup, famine/thirst/plague, priest vs leader, debt bondage, crowding split
    for (const g of W0.groups || []) {
      if (g.dead || !g.home) continue;
      const mem = g.members.map(id => W0._a.get(id)).filter(Boolean);
      const n = mem.length;
      if (n < 4) continue;
      const L = W0._a.get(g.leader);

      // B1. Discontent / plot against leader
      if (n >= 5 && L) {
        const angry = mem.filter(a => a !== L && (a.res || 0) > 0.55);
        const plotter = mem.filter(a => a !== L).sort((a, b) => ((b.intr || 0) * 2 + (b.res || 0)) - ((a.intr || 0) * 2 + (a.res || 0)))[0];
        const share = angry.length / Math.max(1, n - 1);
        const intr = plotter ? (plotter.intr || 0) : 0;
        let stage = null;
        if ((intr >= 4 && share >= 0.22) || (share >= 0.45 && g.legit < 0.45)) stage = 'hot';
        else if ((intr >= 3 && share >= 0.14) || share >= 0.30) stage = 'warm';
        else if ((intr >= 2.5 && g.legit < 0.65) || (share >= 0.20 && g.legit < 0.58)) stage = 'low';
        if (stage) {
          const reasons = plotter && SIM.resWhy ? SIM.resWhy(W0, plotter).slice(0, 2).map(w => w[0]) : [];
          const legitW = SIM.word ? SIM.word('legit', g.legit, null, true) : '';
          const why = [
            intr >= 2 && plotter ? `${plotter.name} плетёт интриги` : `недовольных в деревне: ${angry.length} из ${n}`,
            reasons.length ? reasons.join('; ') : (legitW ? `к власти: ${legitW}` : '')
          ].filter(Boolean).join(' · ');
          out.push({
            id: `coup:${g.id}`, kind: 'coup', stage, score: (STAGE_RANK[stage] * 3) + share * 4 + intr,
            title: stage === 'hot' ? `В «${g.name}» зреет переворот` : `В «${g.name}» копится обида на вождя`,
            where: `«${g.name}»`, why,
            x: plotter ? plotter.x : g.home.x, y: plotter ? plotter.y : g.home.y, z: 2.3,
            gs: [g.id], who: [plotter?.id, L.id].filter(Boolean), aId: plotter ? plotter.id : L.id, gId: g.id,
            matchTypes: ['coup', 'revolt', 'schism', 'law']
          });
        }
      }

      // B2. Thirst, plague, famine, dirty water
      if (g.thirst || !g.wsrc) {
        out.push({
          id: `water:${g.id}`, kind: 'water', stage: 'hot', score: 11,
          title: `«${g.name}» осталась без воды`,
          where: `«${g.name}»`, why: 'источник пересох или недоступен — люди слабеют и могут уйти',
          x: g.home.x, y: g.home.y, z: 2.3, gs: [g.id], who: L ? [L.id] : [], aId: g.leader, gId: g.id,
          matchTypes: ['crisis', 'famine', 'death']
        });
      } else if ((g.dirty || 0) > 0.45) {
        out.push({
          id: `water:${g.id}`, kind: 'water', stage: 'low', score: 4.5,
          title: `В «${g.name}» портится вода`,
          where: `«${g.name}»`, why: 'люди чаще болеют, деревне нужен чистый колодец',
          x: g.home.x, y: g.home.y, z: 2.2, gs: [g.id], who: L ? [L.id] : [], aId: g.leader, gId: g.id,
          matchTypes: ['plague', 'crisis']
        });
      }
      if ((g.sick || 0) > 0) {
        out.push({
          id: `plague:${g.id}`, kind: 'plague', stage: 'hot', score: 12,
          title: `В «${g.name}» идёт мор`,
          where: `«${g.name}»`, why: 'болезнь косит деревню и может перекинуться на соседей',
          x: g.home.x, y: g.home.y, z: 2.2, gs: [g.id], who: L ? [L.id] : [], aId: g.leader, gId: g.id,
          matchTypes: ['plague']
        });
      }
      const foodPer = (g.treasury || 0) / Math.max(1, n);
      if (foodPer < 2.2) {
        const stage = foodPer < 1.1 ? 'hot' : 'warm';
        out.push({
          id: `famine:${g.id}`, kind: 'famine', stage, score: stage === 'hot' ? 10.5 : 7.2,
          title: stage === 'hot' ? `«${g.name}» на грани голода` : `В «${g.name}» тают запасы еды`,
          where: `«${g.name}»`, why: `в амбаре осталось около ${Math.round(g.treasury || 0)} мер еды на ${n} чел.`,
          x: g.home.x, y: g.home.y, z: 2.2, gs: [g.id], who: L ? [L.id] : [], aId: g.leader, gId: g.id,
          matchTypes: ['famine', 'crisis', 'aid']
        });
      }

      // B3. Priest vs ruler tension in zealous/fanatic faith
      const f = g.faith && W0.faiths && W0.faiths[g.faith];
      const P = mem.find(m => m.job === 'pray' && m !== L);
      if (f && P && L && (f.zeal === 'fanatic' || f.zeal === 'zealous')) {
        const cruel = g.tyr && g.tyr.L === L.id && W0.tick - g.tyr.t < 360 * 5;
        const godless = (L.piety || 0) < 0.35 || L.faith !== g.faith;
        if (cruel || godless || f.zeal === 'fanatic') {
          const stage = f.zeal === 'fanatic' && (cruel || godless) ? 'hot' : f.zeal === 'fanatic' ? 'warm' : 'warm';
          const reason = cruel ? 'вождь брал хлеб у голодных' : L.faith !== g.faith ? 'вождь держится чужой веры' : godless ? 'вождь холоден к вере' : 'слово жреца выше слова вождя';
          out.push({
            id: `priest:${g.id}`, kind: 'priest', stage, score: stage === 'hot' ? 9.5 : 6.5,
            title: f.zeal === 'fanatic' ? `Жрец ${P.name} теснит вождя в «${g.name}»` : `Жрец ${P.name} недоволен вождём «${g.name}»`,
            where: `«${g.name}»`, why: `${f.name} (${SIM.FAITH_CHAR.zeal.words[f.zeal]}): ${reason}`,
            x: P.x, y: P.y, z: 2.4, gs: [g.id], who: [P.id, L.id], aId: P.id, gId: g.id,
            matchTypes: ['faith', 'coup']
          });
        }
      }

      // B4. Debt bondage unrest
      if (g.coin) {
        const bonded = mem.filter(m => m.bond);
        if (bonded.length >= 2) {
          const stage = bonded.length >= 4 || bonded.length / n >= 0.25 ? 'warm' : 'low';
          out.push({
            id: `debt:${g.id}`, kind: 'debt', stage, score: stage === 'warm' ? 6.2 : 3.8,
            title: `В «${g.name}» растёт кабала`,
            where: `«${g.name}»`, why: `в кабале ${bonded.length} чел. — возможен бунт должников или списание долгов`,
            x: g.home.x, y: g.home.y, z: 2.2, gs: [g.id], who: [bonded[0].id], aId: bonded[0].id, gId: g.id,
            matchTypes: ['revolt', 'law', 'debt']
          });
        }
      }

      // B5. Crowding split
      if (g.room !== undefined && g.room < 0.30 && n >= 16) {
        const stage = g.room < 0.16 ? 'warm' : 'low';
        out.push({
          id: `split:${g.id}`, kind: 'split', stage, score: stage === 'warm' ? 5.8 : 3.4,
          title: `«${g.name}» тесно — зреет выдел`,
          where: `«${g.name}»`, why: `${SIM.word ? SIM.word('room', g.room, null, true) : 'земли не хватает'}: часть семей может уйти строить новую деревню`,
          x: g.home.x, y: g.home.y, z: 2.0, gs: [g.id], who: L ? [L.id] : [], aId: g.leader, gId: g.id,
          matchTypes: ['schism', 'settle']
        });
      }
    }

    // C. Personal blood feuds (a.feud)
    const feuds = W0.agents.filter(a => a.feud && !a.feud.done).slice(0, 4);
    for (const a of feuds) {
      const g = a.group && W0._g.get(a.group);
      out.push({
        id: `feud:${a.id}`, kind: 'feud', stage: 'warm', score: 6.0,
        title: `${a.name} ждёт мести`,
        where: g ? `«${g.name}»` : 'в пути',
        why: `за ${a.feud.rel} ${a.feud.v}: цель — ${a.feud.personal ? a.feud.Lname : `«${a.feud.gname}»`}`,
        x: a.x, y: a.y, z: 2.5, gs: g ? [g.id] : [], who: [a.id], aId: a.id, gId: g ? g.id : null,
        matchTypes: ['feud', 'coup', 'conflict', 'war', 'death']
      });
    }

    out.sort((a, b) => STAGE_RANK[b.stage] - STAGE_RANK[a.stage] || b.score - a.score);
    // КМ1.4: in the campaign only what the hero can know smoulders
    return (typeof heroEmberFilter === 'function' ? heroEmberFilter(out) : out).slice(0, 14);
  }

  function syncEmberOutcomes(W0, current) {
    if (trackSeed !== W0.seed || W0.tick < trackTick) resetTrack(W0.seed);
    const curIds = new Set(current.map(e => e.id));
    const recentEvs = visibleEvents();

    // Check embers that left the active list: did they flare into a real event or fade away?
    for (const [id, prev] of activeTracked.entries()) {
      if (curIds.has(id)) continue;
      activeTracked.delete(id);
      const hit = recentEvs.find(ev => {
        if (ev.t < prev.since - 30) return false;
        if (!prev.matchTypes.includes(ev.type)) return false;
        const gHit = (ev.gs || []).some(gid => prev.gs.includes(gid));
        const wHit = (ev.who || []).some(aid => prev.who.includes(aid));
        return gHit || wHit;
      });
      if (hit) {
        outcomes.unshift({
          id: `${id}@${hit.id}`, title: prev.title, where: prev.where,
          outcome: 'flared', why: hit.text, t: hit.t, evId: hit.id,
          x: hit.x ?? prev.x, y: hit.y ?? prev.y, aId: prev.aId, gId: prev.gId
        });
      } else {
        const calmWhy = prev.kind === 'war' ? 'вражда остыла без похода'
          : prev.kind === 'famine' ? 'амбар пополнен, угроза голода отступила'
          : prev.kind === 'water' ? 'водоснабжение наладилось'
          : prev.kind === 'plague' ? 'мор утих'
          : prev.kind === 'coup' ? 'недовольство улеглось или власть сменилась мирно'
          : prev.kind === 'priest' ? 'спор жреца и вождя утих'
          : 'напряжение сошло на нет';
        outcomes.unshift({
          id: `${id}@fade@${W0.tick}`, title: prev.title, where: prev.where,
          outcome: 'faded', why: calmWhy, t: W0.tick, evId: null,
          x: prev.x, y: prev.y, aId: prev.aId, gId: prev.gId
        });
      }
      if (outcomes.length > 18) outcomes.pop();
    }

    // Seed initial outcomes from recent chronicle flares when opening an already mature world
    if (trackTick < 0 && outcomes.length === 0) {
      const FLARE_TYPES = new Set(['war', 'battle', 'coup', 'revolt', 'schism', 'famine', 'plague', 'feud']);
      const recentFlares = recentEvs.filter(e => FLARE_TYPES.has(e.type)).slice(0, 6);
      for (const ev of recentFlares) {
        outcomes.push({
          id: `seed@${ev.id}`, title: ev.text, where: `г.${Math.floor(ev.t / 360)}`,
          outcome: 'flared', why: ev.why || 'вспыхнуло в летописи острова', t: ev.t, evId: ev.id,
          x: ev.x, y: ev.y, aId: (ev.who || [])[0] || null, gId: (ev.gs || [])[0] || null
        });
      }
    }

    for (const e of current) {
      const prev = activeTracked.get(e.id);
      activeTracked.set(e.id, Object.assign({}, e, { since: prev ? prev.since : W0.tick }));
    }
    trackTick = W0.tick;
  }

  /* ----- 3. Society Compass mini SVG & interactive popover canvas ----- */
  function drawMiniCompass(W0) {
    const svg = $('indCompassMini'); if (!svg) return;
    const gs = (W0.groups || []).filter(g => g.home && !g.dead && RC.get(g.id));
    const dots = gs.map(g => {
      const r = RC.get(g.id);
      const cx = (2.5 + r.c * 15).toFixed(1), cy = (17.5 - r.b * 15).toFixed(1);
      const rad = g.members.length >= 20 ? 2.1 : 1.5;
      return `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${hueC(g.hue, .95)}"/>`;
    }).join('');
    svg.innerHTML = `<line x1="10" y1="2" x2="10" y2="18" stroke="rgba(218,178,106,.35)" stroke-width="0.9"/><line x1="2" y1="10" x2="18" y2="10" stroke="rgba(218,178,106,.35)" stroke-width="0.9"/>${dots}`;
    const cnt = $('indCompassCnt');
    if (cnt) cnt.textContent = String(gs.length);
  }

  function drawPopoverCompass(W0) {
    const box = $('indCompBox'), cv = $('indCompCv');
    if (!box || !cv || !box.clientWidth) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(box.clientWidth * dpr), H = Math.round(box.clientHeight * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    const L = 20 * dpr, Rm = 12 * dpr, T = 12 * dpr, B = 24 * dpr, pw = W - L - Rm, ph = H - T - B;
    const X = v => L + v * pw, Y = v => T + (1 - v) * ph;

    // Subtle quadrant tints & brass crosshairs
    x.fillStyle = 'rgba(201,163,97,.05)';
    x.fillRect(X(0), Y(1), pw / 2, ph / 2);
    x.fillRect(X(.5), Y(.5), pw / 2, ph / 2);
    x.strokeStyle = 'rgba(218,178,106,.28)'; x.lineWidth = 1 * dpr;
    x.strokeRect(X(0), Y(1), pw, ph);
    x.setLineDash([3 * dpr, 4 * dpr]);
    x.beginPath(); x.moveTo(X(.5), Y(1)); x.lineTo(X(.5), Y(0)); x.moveTo(X(0), Y(.5)); x.lineTo(X(1), Y(.5)); x.stroke();
    x.setLineDash([]);

    x.font = `500 ${10.5 * dpr}px Inter, system-ui, sans-serif`; x.fillStyle = 'rgba(182,170,149,.82)';
    x.textAlign = 'left'; x.fillText('торговые общины', X(0) + 6 * dpr, Y(1) + 14 * dpr); x.fillText('воинские братства', X(0) + 6 * dpr, Y(0) - 7 * dpr);
    x.textAlign = 'right'; x.fillText('олигархии и княжества', X(1) - 6 * dpr, Y(1) + 14 * dpr); x.fillText('деспотии и державы', X(1) - 6 * dpr, Y(0) - 7 * dpr);
    x.textAlign = 'center'; x.font = `${10 * dpr}px Inter, system-ui, sans-serif`;
    x.fillText('власть у многих  ←  →  власть у немногих', X(.5), H - 6 * dpr);
    x.save(); x.translate(10 * dpr, Y(.5)); x.rotate(-Math.PI / 2); x.fillText('сила  ←  →  торговля', 0, 0); x.restore();

    const gs = (W0.groups || []).filter(g => g.home && !g.dead && RC.get(g.id)).sort((a, b) => a.members.length - b.members.length);
    compassHits = [];
    // Trails (g.rhist) fading from past to present
    for (const g of gs) {
      const r = RC.get(g.id), tr = (g.rhist || []).concat([[r.c, r.b]]);
      if (tr.length < 2) continue;
      for (let i = 1; i < tr.length; i++) {
        const a = 0.14 + 0.62 * (i / (tr.length - 1));
        x.strokeStyle = hueC(g.hue, a);
        x.lineWidth = (0.9 + 1.1 * (i / (tr.length - 1))) * dpr;
        x.beginPath(); x.moveTo(X(tr[i - 1][0]), Y(tr[i - 1][1])); x.lineTo(X(tr[i][0]), Y(tr[i][1])); x.stroke();
      }
    }
    const placed = [];
    for (const g of gs.slice().reverse()) {
      const r = RC.get(g.id), px = X(r.c), py = Y(r.b), rad = (3.8 + 1.7 * Math.sqrt(g.members.length)) * dpr;
      x.beginPath(); x.arc(px, py, rad, 0, 7); x.fillStyle = hueC(g.hue, .92); x.fill();
      x.strokeStyle = '#0d1521'; x.lineWidth = 1.4 * dpr; x.stroke();
      if (g.faith && W0.faiths && W0.faiths[g.faith]) {
        x.setLineDash([2 * dpr, 2 * dpr]); x.strokeStyle = hueC(W0.faiths[g.faith].hue, .9);
        x.beginPath(); x.arc(px, py, rad + 3 * dpr, 0, 7); x.stroke(); x.setLineDash([]);
      }
      compassHits.push({ x: px, y: py, r: rad + 6 * dpr, g, regime: r });
      x.font = `600 ${10.5 * dpr}px "Source Serif 4", Georgia, serif`;
      const tw = x.measureText(g.name).width;
      let lx = px + rad + 5 * dpr, align = 'left';
      if (lx + tw > W - 6 * dpr) { lx = px - rad - 5 * dpr; align = 'right'; }
      const left = align === 'left' ? lx : lx - tw;
      if (placed.some(p => left < p.x + p.w + 3 * dpr && left + tw + 3 * dpr > p.x && Math.abs(p.y - py) < 15 * dpr)) continue;
      placed.push({ x: left, y: py, w: tw });
      x.textAlign = align; x.lineJoin = 'round';
      x.strokeStyle = 'rgba(9,16,26,.92)'; x.lineWidth = 3 * dpr; x.strokeText(g.name, lx, py + 3.5 * dpr);
      x.fillStyle = '#f5eee2'; x.fillText(g.name, lx, py + 3.5 * dpr);
    }
    if (!gs.length) {
      x.textAlign = 'center'; x.fillStyle = 'rgba(182,170,149,.8)'; x.font = `${12 * dpr}px Inter, system-ui, sans-serif`;
      x.fillText('Оседлых деревень пока нет', X(.5), Y(.5));
    }
  }

  /* ----- 4. Popover renderers ----- */
  function renderPopover(W0, eraInfo, embers) {
    const pop = $('indPop'), body = $('indPopBody'), title = $('indPopTitle');
    if (!pop || !body || !openKind) return;
    title.textContent = POP_TITLES[openKind] || '';
    if (openKind === 'era') {
      const past = pastEras(W0), last = past[0];
      const nextHint = eraInfo.second && eraInfo.second.score >= 2.5 && eraInfo.second.name !== eraInfo.name
        ? `<p class="ind-sub">Рядом складывается: <b>${esc(eraInfo.second.name.toLowerCase())}</b>${eraInfo.second.why ? ` (${esc(eraInfo.second.why)})` : ''}.</p>` : '';
      body.innerHTML = `<div class="ind-card">
          <h4>Складывается: ${esc(eraInfo.name)}</h4>
          <p class="ind-sub">Годы ${eraInfo.y0}–${eraInfo.yEnd} · до итога десятилетия ${eraInfo.remY} ${eraInfo.remY === 1 ? 'год' : eraInfo.remY < 5 ? 'года' : 'лет'}</p>
          <p>${eraInfo.top.why ? esc(eraInfo.top.why[0].toUpperCase() + eraInfo.top.why.slice(1)) + '.' : 'Крупных переломов за это десятилетие пока мало.'}</p>
          ${nextHint}
        </div>
        ${last ? `<div class="ind-card">
          <h4>Прошлая эпоха: ${esc(eraShortTitle(last))}</h4>
          <p class="ind-sub">${esc(last.text)}</p>
          ${last.why ? `<p>${esc(last.why.replace(/\d+\.\d{2,}/g, m => String(Math.round(+m))))}</p>` : ''}
          <button type="button" class="evlink" data-ev="${last.id}">Открыть в хронике ↗</button>
        </div>` : '<p class="empty">Первое десятилетие ещё не завершилось — итог подведётся в год 10.</p>'}
        ${past.length > 1 ? `<p class="ind-sub"><b>Прошлые десятилетия</b></p><ul class="vh-turns">${past.slice(1, 10).map(e => `<li><button type="button" class="evlink" data-ev="${e.id}">${esc(e.text)}</button></li>`).join('')}</ul>` : ''}`;
    } else if (openKind === 'compass') {
      const gs = (W0.groups || []).filter(g => g.home && !g.dead && RC.get(g.id)).sort((a, b) => b.members.length - a.members.length);
      const driftTxt = g => {
        const r = RC.get(g.id), tr = g.rhist || [];
        if (g.rcand && g.rcand !== g.rtype) return `→ ${g.rcand.toLowerCase()}`;
        if (tr.length < 3) return '';
        const dc = r.c - tr[0][0], db = r.b - tr[0][1];
        if (Math.abs(dc) < 0.08 && Math.abs(db) < 0.08) return '';
        return Math.abs(dc) >= Math.abs(db) ? (dc > 0 ? 'к единоличию' : 'к совету') : (db > 0 ? 'к торговле' : 'к силе');
      };
      body.innerHTML = `<div class="comp-box" id="indCompBox"><canvas id="indCompCv" aria-label="Компас уклада деревень"></canvas></div>
        <p class="comp-tip" id="indCompTip">Нажмите на точку или деревню ниже, чтобы перейти к ней на карте.</p>
        ${gs.length ? `<ul class="comp-list">${gs.map(g => {
          const r = RC.get(g.id), dr = driftTxt(g);
          return `<li class="comp-row"><button type="button" class="comp-go" data-ind-village="${g.id}"><i style="background:${hueC(g.hue)}"></i><span><b>${esc(g.name)}</b></span><small>${esc(r.type.toLowerCase())}${dr ? ` · ${esc(dr)}` : ''}</small></button><button type="button" class="evlink" data-vh="${g.id}" title="История деревни">история</button></li>`;
        }).join('')}</ul>` : '<p class="empty">Оседлых деревень пока нет.</p>'}`;
      drawPopoverCompass(W0);
      const cv = $('indCompCv'), tip = $('indCompTip');
      if (cv) {
        const hitAt = ev => {
          const rect = cv.getBoundingClientRect(), dpr = cv.width / Math.max(1, rect.width);
          const mx = (ev.clientX - rect.left) * dpr, my = (ev.clientY - rect.top) * dpr;
          return compassHits.filter(h => Math.hypot(h.x - mx, h.y - my) <= h.r).sort((a, b) => a.r - b.r)[0] || null;
        };
        cv.onpointermove = ev => {
          const h = hitAt(ev);
          if (tip) tip.textContent = h ? `«${h.g.name}» — ${h.regime.type.toLowerCase()} (${h.g.members.length} чел.)` : 'Нажмите на точку или деревню ниже, чтобы перейти к ней на карте.';
        };
        cv.onpointerdown = ev => {
          const h = hitAt(ev);
          if (h && h.g.home) focusWorldPoint(h.g.home.x, h.g.home.y, 2.2, h.g.leader, h.g.id);
        };
      }
    } else if (openKind === 'embers') {
      const tabs = `<div class="ind-tabs" role="tablist">
        <button type="button" data-ember-tab="now" class="${emberTab === 'now' ? 'on' : ''}" role="tab" aria-selected="${emberTab === 'now'}">Сейчас (${embers.length})</button>
        <button type="button" data-ember-tab="done" class="${emberTab === 'done' ? 'on' : ''}" role="tab" aria-selected="${emberTab === 'done'}">Исходы (${outcomes.length})</button>
      </div>`;
      if (emberTab === 'now') {
        body.innerHTML = tabs + (embers.length
          ? `<ul class="ember-list">${embers.map((e, i) => `<li><button type="button" class="ember-item" data-ember-go="${i}">
              <span class="ember-top"><strong>${esc(e.title)}</strong><span class="ember-tag ${STAGE_CLS[e.stage]}">${STAGE_LABEL[e.stage]}</span></span>
              <span class="ember-why">${esc(e.why)}</span>
            </button></li>`).join('')}</ul>`
          : '<p class="empty">Сейчас на острове спокойно: очагов вражды, голода и бунта не видно.</p>');
      } else {
        body.innerHTML = tabs + (outcomes.length
          ? `<ul class="ember-list">${outcomes.map((o, i) => `<li><button type="button" class="ember-item" ${o.evId ? `data-ev="${o.evId}"` : `data-outcome-go="${i}"`}>
              <span class="ember-top"><strong>${esc(o.title)}</strong><span class="ember-tag ${o.outcome === 'flared' ? 'st-flared' : 'st-faded'}">${o.outcome === 'flared' ? 'вспыхнуло' : 'угасло'}</span></span>
              <span class="ember-why">г.${Math.floor((o.t || 0) / 360)} · ${esc(o.why)}</span>
            </button></li>`).join('')}</ul>`
          : '<p class="empty">Исходов пока нет: наблюдайте за очагами — здесь появится, что вспыхнуло, а что угасло.</p>');
      }
    }
  }

  let lastEmbers = [];
  function updateLiveIndicators(force) {
    if (!S || !$('indBar')) return;
    const k = `${S.seed}:${Math.floor(S.tick / 15)}:${S.evId || 0}:${S.groups.length}:${openKind || ''}:${emberTab}`;
    if (!force && k === indKey) return;
    indKey = k;

    const eraInfo = formingEra(S);
    const past = pastEras(S);
    const curEraLabel = past.length ? eraShortTitle(past[0]) : eraInfo.name;
    const eraNameEl = $('indEraName'), eraNextEl = $('indEraNext');
    if (eraNameEl) eraNameEl.textContent = curEraLabel;
    if (eraNextEl) eraNextEl.textContent = past.length && eraInfo.name !== curEraLabel ? `→ ${eraInfo.name.toLowerCase()}` : '';

    drawMiniCompass(S);

    const embers = scanEmbers(S);
    syncEmberOutcomes(S, embers);
    lastEmbers = embers;

    const embBtn = $('indEmbersBtn'), embCnt = $('indEmbersCnt');
    if (embCnt) embCnt.textContent = String(embers.length);
    if (embBtn) {
      const heat = embers.some(e => e.stage === 'hot') ? 'hot' : embers.some(e => e.stage === 'warm') ? 'warm' : 'calm';
      embBtn.dataset.heat = heat;
    }

    if (openKind) renderPopover(S, eraInfo, embers);
  }

  function closePop() {
    openKind = null;
    const pop = $('indPop');
    if (pop) pop.hidden = true;
    for (const b of document.querySelectorAll('#indBar [data-ind]')) {
      b.classList.remove('on');
      b.setAttribute('aria-expanded', 'false');
    }
  }

  function togglePop(kind) {
    if (openKind === kind) { closePop(); return; }
    openKind = kind;
    const pop = $('indPop');
    if (pop) pop.hidden = false;
    for (const b of document.querySelectorAll('#indBar [data-ind]')) {
      const on = b.dataset.ind === kind;
      b.classList.toggle('on', on);
      b.setAttribute('aria-expanded', String(on));
    }
    updateLiveIndicators(true);
  }

  for (const b of document.querySelectorAll('#indBar [data-ind]')) {
    b.addEventListener('click', ev => { ev.stopPropagation(); togglePop(b.dataset.ind); });
  }
  $('indPopX')?.addEventListener('click', closePop);

  $('indPopBody')?.addEventListener('click', ev => {
    const tabBtn = ev.target.closest && ev.target.closest('[data-ember-tab]');
    if (tabBtn) { emberTab = tabBtn.dataset.emberTab; updateLiveIndicators(true); return; }
    const vBtn = ev.target.closest && ev.target.closest('[data-ind-village]');
    if (vBtn) {
      const g = S._g.get(+vBtn.dataset.indVillage);
      if (g && g.home) focusWorldPoint(g.home.x, g.home.y, 2.2, g.leader, g.id);
      return;
    }
    const eBtn = ev.target.closest && ev.target.closest('[data-ember-go]');
    if (eBtn) {
      const e = lastEmbers[+eBtn.dataset.emberGo];
      if (e) focusWorldPoint(e.x, e.y, e.z, e.aId, e.gId);
      return;
    }
    const oBtn = ev.target.closest && ev.target.closest('[data-outcome-go]');
    if (oBtn) {
      const o = outcomes[+oBtn.dataset.outcomeGo];
      if (o) focusWorldPoint(o.x, o.y, 2.1, o.aId, o.gId);
      return;
    }
    if (ev.target.closest && (ev.target.closest('[data-ev]') || ev.target.closest('[data-vh]'))) closePop();
  });

  document.addEventListener('click', ev => {
    if (!openKind) return;
    if (ev.target.closest && (ev.target.closest('#indPop') || ev.target.closest('#indBar'))) return;
    closePop();
  });
  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && openKind) closePop();
  });

  window.__updateLiveIndicators = updateLiveIndicators;
  setInterval(() => updateLiveIndicators(false), 600);
})();
