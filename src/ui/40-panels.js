/* ---------- panels ---------- */
const BUILD_LABEL = { swing: 'качели', larder: 'свой амбар', house: 'дом', rebuild: 'перестройка дома', mend: 'починка дома', extend: 'прируб к дому', yardOut: 'постройка во дворе', store: 'клеть', barn: 'хлев', fence: 'плетень', brew: 'пивоварня', workshop: 'мастерская', granary: 'амбар', shrine: 'святилище', well: 'колодец', bridge: 'мост', palisade: 'участок частокола', repair: 'починка дома', fboat: 'лодка', field: 'поле', tower: 'дозорная вышка', rampart: 'вал и ров', hillfort: 'городище', castle: 'деревянный замок на насыпи', temple: 'храм', priesthouse: 'дом жреца', chapel: 'часовня у тропы', hostel: 'приют для паломников', cloister: 'монастырь', inn: 'постоялый двор', pit: 'яма для пленных', smithy: 'кузня', kiln: 'гончарная печь', bloomery: 'сыродутный горн', saltern: 'солеварня', tavern: 'корчма', bath: 'баня', thing: 'место схода', mill: 'водяная мельница', haybarn: 'сенник', shepherdHut: 'пастушья заимка', pier: 'пристань' };
const siteLabel = st => !st ? 'площадка' : st.kind === 'yardOut' ? (BUILD_LABEL[st.part] || 'постройка во дворе') : st.kind === 'house' && st.hk && SIM.HOUSE_KIND?.[st.hk] ? SIM.HOUSE_KIND[st.hk].word : (BUILD_LABEL[st.kind] || 'площадка');
const BUILD_PHASE_LABEL = { ground: 'готовят площадку', clear: 'разбирают старое', dig: 'копают', bank: 'насыпают вал', motte: 'насыпают курган', bailey: 'ставят двор и частокол', tower: 'ставят башню', cells: 'ставят ограду и кельи', church: 'возводят церковь', supply: 'подвозят материалы', frame: 'собирают каркас', roof: 'кроют крышу', supports: 'ставят опоры', posts: 'ставят колья', deck: 'кладут настил', lining: 'укрепляют стенки', finish: 'заканчивают работу' };
function spark(id, arr) {
  const c = $(id), dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
  if (!w) return;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const x = c.getContext('2d'), data = arr.slice(-240);
  x.clearRect(0, 0, c.width, c.height);
  if (data.length < 2) return;
  const mx = Math.max(...data), mn = Math.min(0, ...data), rng = (mx - mn) || 1;
  x.beginPath();
  data.forEach((v, i) => { const px = i / (data.length - 1) * c.width, py = c.height - 2 * dpr - (v - mn) / rng * (c.height - 4 * dpr); i ? x.lineTo(px, py) : x.moveTo(px, py); });
  x.strokeStyle = C.slate; x.lineWidth = 1.5 * dpr; x.stroke();
  x.lineTo(c.width, c.height); x.lineTo(0, c.height); x.closePath(); x.fillStyle = rgba(C.slate, .12); x.fill();
}
const QF = { food: ['мера еды', 'меры еды', 'мер еды'], wood: ['бревно', 'бревна', 'брёвен'], stone: ['глыба камня', 'глыбы камня', 'глыб камня'], tools: ['орудие', 'орудия', 'орудий'], iron: ['крица железа', 'крицы железа', 'криц железа'], ironTools: ['железное орудие', 'железных орудия', 'железных орудий'], salt: ['мера соли', 'меры соли', 'мер соли'], pots: ['горшок', 'горшка', 'горшков'], hay: ['мера сена', 'меры сена', 'мер сена'] };
const goodsTxt = (q, k) => { const n = Math.max(1, Math.round(q)), f = QF[k] || ['мера добра', 'меры добра', 'мер добра']; return `${n} ${n % 10 === 1 && n % 100 !== 11 ? f[0] : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)) ? f[1] : f[2]}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = v => Math.round(v * 100);
function ui(force) {
  if (typeof heroTick === 'function') heroTick();
  RC.clear(); for (const g of S.groups) if (g.home) RC.set(g.id, SIM.regime(S, g));
  $('year').textContent = `Год ${Math.floor(S.tick / 360)}`;
  const weather = S.weather?.kind;
  const weatherLabel = weather === 'storm' ? '🌊 шторм' : weather === 'rain' ? '☂ дождь'
    : weather === 'frost' ? '❄ ранний мороз' : S.tick < (S.drought || 0) ? '☀ засуха' : '';
  $('season').textContent = ['зима', 'весна', 'лето', 'осень'][SIM.seasonOf(S.tick, S.climate)] + (weatherLabel ? ' · ' + weatherLabel : '');
  const h = S.hist, inG = S.groups.reduce((s, g) => s + g.members.length, 0);
  $('mPop').textContent = SIM.popOf(S);
  drawFates();
  $('hYear').textContent = $('year').textContent; $('hSeason').textContent = $('season').textContent;
  $('hPop').textContent = SIM.popOf(S); $('hGroups').textContent = S.groups.length;
  $('hEnt').textContent = (h.entropy[h.entropy.length - 1] || 0).toFixed(2); $('hGini').textContent = (h.gini[h.gini.length - 1] || 0).toFixed(2);
  $('mGroups').textContent = `${S.groups.length}`;
  $('mEnt').textContent = (h.entropy[h.entropy.length - 1] || 0).toFixed(2);
  $('mGini').textContent = (h.gini[h.gini.length - 1] || 0).toFixed(2);
  spark('sPop', h.pop); spark('sGroups', h.groups); spark('sEnt', h.entropy); spark('sGini', h.gini);
  const big = S.groups.reduce((m, g) => g.members.length > (m ? m.members.length : 0) ? g : m, null);
  const st = S.stats, maxD = S.groups.reduce((m, g) => Math.max(m, g.depth), 0);
  $('tally').textContent = `В деревнях и ватагах ${S.agents.length ? pct(inG / S.agents.length) : 0}% людей. Крупнейшая: ${big ? `«${big.name}», ${big.members.length}` : 'нет'}. Поселений ${S.groups.filter(g => g.home).length}, домов ${S.groups.reduce((s, g) => s + g.houses.length, 0)}, полей ${S.groups.reduce((s, g) => s + g.fields.length, 0)}, мастерских ${S.groups.filter(g => g.workshop).length}, руин ${(S.ruins || []).length}. Мастеров ${S.agents.filter(a => a.master && a.master !== 'gather').length}. Государств сейчас ${(S.states || []).length} (возникало ${st.states || 0}). Походов ${st.wars || 0}, битв ${st.battles || 0}, завоеваний ${st.conquests || 0}, восстаний ${st.revolts || 0}, грабежей караванов ${st.raids || 0}; в боях погибло ${st.war || 0}; стража прогоняла чужаков ${st.border || 0} раз; монета в ${S.groups.filter(g => g.coin).length} дер., займов ${st.loans || 0}, в кабале сейчас ${S.agents.filter(a => a.bond).length}, списаний долгов ${st.jubilees || 0}, восстаний должников ${st.debtRevolts || 0}; данников сейчас ${S.groups.filter(g => g.lord).length}. Караванов в пути ${S.agents.filter(a => a.car).length}, торговых путей ${Object.keys(S.routes || {}).length}, сделок ${S.stats.trades || 0}. Ступеней власти до ${maxD || 1}. За всё время: переворотов ${st.coups}, расколов ${st.schisms}, стычек ${st.conflicts}, слияний ${st.merges}, наведений порядка ${st.reforms}.`;
  updateChronicle(force);
  const gs = S.groups.slice().sort((a, b) => b.members.length - a.members.length).slice(0, 10);
  $('groups').innerHTML = gs.length ? gs.map(g => {
    const L = S._a.get(g.leader), age = Math.floor((S.tick - g.founded) / 360);
    return `<button class="grp" data-a="${g.leader}" data-g="${g.id}"><i style="background:${hueC(g.hue)}"></i><strong>${esc(g.name)}${g.home && g.members.length >= 5 && RC.get(g.id) ? ` · <span style="font-weight:400;color:var(--slate)">${esc(RC.get(g.id).type.toLowerCase())}</span>` : ''}</strong><span class="n">${g.members.length}</span>
    <small>${g.home ? 'вождь' : 'вожак'} ${esc(L ? L.name : '?')}${g.gen > 1 ? `, ${g.gen}-й по счёту` : ', основатель'} · ${age ? yrsTxt(age) : 'меньше года'} · ${g.home ? `домов ${g.houses.length}${g.shelters?.length ? `, шалашей ${g.shelters.length}` : ''}, полей ${g.fields.length}${g.workshop ? ', мастерская' : ''}${g.granary ? ', амбар' : ''}${g.fortifications?.length ? `, участков частокола ${g.fortifications.length}` : ''}${g.terr ? `, земли ${g.terr} кл.` : ''}${g.site ? ` · стройка «${siteLabel(g.site)}», ${BUILD_PHASE_LABEL[g.site.phase] || 'в работе'}, ${Math.floor(100 * g.site.prog / g.site.need)}%` : ''}${g.gov === 'assembly' ? ', вече' : ''}${g.land === 'private' ? ', частные поля' : ''}${g.coin ? ', монета' : ''}${g.lord && S._g.get(g.lord) ? ` · данник «${esc(S._g.get(g.lord).name)}»` : ''}${(() => { const v = S.groups.filter(o => o.lord === g.id); return v.length ? ` · данники: ${esc(v.map(o => o.name).join(', '))}` : ''; })()} · еда ${Math.round(g.treasury)}, лес ${Math.round(g.wood)}, камень ${Math.round(g.stone || 0)}, орудия ${Math.round(g.tools || 0)}${g.stoneCell === null ? ' · холмов рядом нет' : ''}` : 'кочует'} · ${SIM.stepsWord(g.depth)} · ${SIM.word('entropy', Math.min(1, g.entropy / 1.6), null, true)}</small>
    <span class="meter" title="${esc(SIM.VILLAGE.entropy.name + ': ' + SIM.VILLAGE.entropy.about)}"><span style="width:${Math.min(100, g.entropy / 1.6 * 100)}%"></span></span></button>`;
  }).join('') : '<p class="empty">Деревень и ватаг пока нет: люди ещё присматриваются друг к другу.</p>';
  drawRiver();
  drawMarket();
  drawSoc();
  portraits(force);
  lore(force);
  card();
  if (typeof window.__updateLiveIndicators === 'function') window.__updateLiveIndicators(force);
}
// Н2: the story of the one you follow — why an event is in it: their own, a relative's, their lineage's, their village's
const STORY_TAG = { self: '', line: 'род', village: 'деревня' }, REL_WORD = { spouse: ['муж', 'жена'], parent: ['отец', 'мать'], child: ['сын', 'дочь'], sibling: ['брат', 'сестра'] };
function relWord(rel) { const p = rel && SIM.personOf(S, rel[1]); return rel ? REL_WORD[rel[0]][p && p.sex === 'f' ? 1 : 0] + (p ? ' ' + p.name : '') : ''; }
let storyCache = null;
function storyCtx() {
  const a = sel != null && SIM.personOf(S, sel); if (!a) return null;
  if (storyCache && storyCache.id === sel && storyCache.tick === S.tick && storyCache.ev === S.evId) return storyCache;
  return (storyCache = { id: sel, tick: S.tick, ev: S.evId, a, fam: SIM.familyOf(S, a), lin: a.lin || a.linId || null });
}
// a minor rite or skirmish (the engine marks it) stays out of «Все события» unless it touches the one you follow
function shownInAll(e) { if (!e.minor) return true; const c = storyCtx(); return !!(c && SIM.storyWhy(S, e, c.a, c.fam, c.lin)); }
function storyList() {
  const c = storyCtx();
  if (!c) return '<li class="empty">Выберите человека на карте или в списке деревень: здесь будет его история — его события, его семьи, рода и деревни.</li>';
  const items = SIM.storyOf(S, sel, 60);
  const talesBlock = typeof storyTalesHtml === 'function' ? storyTalesHtml() : '';
  return `<li class="empty">История: ${esc(c.a.name)}${c.a.alive === false || !S._a.has(sel) ? ' (умер' + (c.a.sex === 'f' ? 'ла' : '') + ')' : ''}</li>` + talesBlock +
    ((typeof annalHtml === 'function' ? (() => { const tags = new Map(items.map(({ ev, why, rel }) => [ev.id, why === 'family' ? esc(relWord(rel)) : STORY_TAG[why] || ''])); return annalHtml(items.map(x => x.ev), e => tags.get(e.id)); })() : items.map(({ ev, why, rel }) => chronicleEntry(ev, why === 'family' ? esc(relWord(rel)) : STORY_TAG[why] || '')).join('')) || '<li class="empty">Пока ничего.</li>');
}
function chronicleEntry(e, tag) {
  const major = isMajor(e);
  const era = e.type === 'era';
  const road = isRoadEvent(e);
  const ico = eventIcon(e);
  const context = e.why && (major || era || road || e.type === 'law' || e.type === 'faith' || e.type === 'brawl' || e.type === 'house')
    ? `<small>${esc(e.why)}</small>` : '';
  const badge = eventBadgeHtml(e);
  const dotCol = road && e.type === 'tax' ? rgba(C.slate, 1) : typeColor(e.type, 1, e.hue);
  const causeBtn = typeof sceneCauseLinkHtml === 'function' ? sceneCauseLinkHtml(e) : '';
  return `<li><button class="ev${major ? ' big' : ''}${era ? ' era' : ''}" data-event="${e.id}">
    <i style="background:${dotCol}"></i>
    <span><time>${eventDate(e)} · ${badge}${esc(ico.label)}${tag ? ` · <b class="story-tag">${tag}</b>` : ''}</time>${esc(e.text)}${context}</span>
  </button>${causeBtn}</li>`;
}

function updateChronicle(force) {
  const events = visibleEvents();
  const latest = events.find(e => isKey(e) && e.type !== 'genesis'), ticker = $('ticker');
  if (latest) {
    ticker.hidden = false;
    ticker.dataset.event = latest.id;
    ticker.innerHTML = `<time>${eventDate(latest)}</time>${esc(latest.text)}`;
  } else ticker.hidden = true;
  const query = archiveQuery.value.trim();
  if (force) {
    const active = !query;
    for (const [id, selected] of [['lf1', active && !logAll && !logMine], ['lf2', active && logAll && !logMine], ['lf3', active && logMine]]) {
      const button = $(id);
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }
  if (query) {
    lastEvt = events[0]?.id;
    showArchiveSearch(events, query);
    return;
  }
  if (archiveSearch) resetArchiveSearch();
  if (logMine) {
    const tk = typeof talesRenderKey === 'function' ? talesRenderKey() : '';
    if (force || events[0]?.id !== lastEvt || storyCache?.id !== sel || storyCache?.tk !== tk) { lastEvt = events[0]?.id; $('log').innerHTML = storyList(); if (storyCache) storyCache.tk = tk; }
    return;
  }
  if (force || events[0]?.id !== lastEvt) {
    lastEvt = events[0]?.id;
    const list = events.filter(e => logAll ? shownInAll(e) : (isKey(e) || (typeof isSceneEvent === 'function' && isSceneEvent(e)))).slice(0, 50);
    $('log').innerHTML = (typeof annalHtml === 'function' ? annalHtml(list) : list.map(e => chronicleEntry(e)).join('')) || '<li class="empty">Пока ничего важного.</li>';
  }
}
// a trait in words: «Властолюбие — честолюбив», a small bar, and on hover what it is and what it changes
function traitRow(kind, v, a, village, neg) {
  const def = (village ? SIM.VILLAGE : SIM.TRAITS)[kind], w = Math.min(100, Math.max(0, v) * 100);
  return `<div class="trw" title="${esc(def.about + ' Влияет: ' + def.affects)}"><em>${def.name}</em><span>${esc(SIM.word(kind, v, a, village))}</span><span class="meter${neg ? ' neg' : ''}"><span style="width:${w}%"></span></span></div>`;
}
function row(label, v, neg) {
  const w = Math.min(100, Math.abs(v) * 100);
  return `<div class="tr"><em>${label}</em><span class="meter${neg || v < 0 ? ' neg' : ''}"><span style="width:${w}%"></span></span><b>${v < 0 ? '−' : ''}${pct(Math.abs(v))}</b></div>`;
}
const EMPTY = '<p class="empty">Нажмите на человека на карте, чтобы проследить за ним: его характер, род, семья, к кому он привязан и чем недоволен.</p>';
function famTxt(a, g, L) {
  const sp = a.spouse && S._a.get(a.spouse), mo = a.mother && S._a.get(a.mother), fa = a.father && S._a.get(a.father);
  const grown = S.agents.filter(o => o.mother === a.id || o.father === a.id), young = SIM.kidsOf(S, a);
  const kids = grown.length + young;
  const parts = [];
  if (sp) parts.push(`${a.sex === 'f' ? 'Замужем за' : 'Женат на'} ${esc(SIM.nameCase(sp, a.sex === 'f' ? 'instrumental' : 'prepositional'))}${sp.group !== a.group ? `, ${sp.group && S._g.get(sp.group) ? `из «${esc(S._g.get(sp.group).name)}»` : 'кочует'}` : ''}`);
  else parts.push(a.age < 17 ? 'Ещё молод для брака' : a.sex === 'f' ? 'Не замужем' : 'Не женат');
  if (kids) parts.push(`${kids} ${kids % 10 === 1 && kids % 100 !== 11 ? 'ребёнок' : kids % 10 > 1 && kids % 10 < 5 && (kids % 100 < 12 || kids % 100 > 14) ? 'ребёнка' : 'детей'}${young ? ` (${young} ещё ${young === 1 ? 'мал' : 'малы'})` : ''}${grown.length ? `: ${grown.slice(0, 3).map(o => esc(o.name)).join(', ')}${grown.length > 3 ? ' и другие' : ''}` : ''}`);
  if (mo || fa) parts.push(`родители: ${[mo, fa].filter(Boolean).map(o => esc(o.name)).join(' и ')}`);
  // the line: its name, founder, how many of it live in this village, and its head here
  if (a.lin && S.lins && S.lins[a.lin]) {
    const lf = S.lins[a.lin], n = g ? SIM.linMembers(S, g, a.lin).length : 0, h = g ? SIM.linHead(S, g, a.lin) : null;
    parts.push(`род ${esc(SIM.clanName(S, a.lin))} (от ${esc(lf.n)}, г. ${yr(lf.t)})${g && n > 1 ? `: в деревне ${n}, глава — ${h === a ? 'сам' + (a.sex === 'f' ? 'а' : '') : h ? esc(h.name) : 'нет'}` : ''}${g && g.dynasty && g.dynLin === a.lin ? ', правящий род' : ''}`);
  }
  const pt = a.patron && S._a.get(a.patron), cl = S.agents.filter(o => o.patron === a.id).length;
  const rep = a.rep || 0, repT = rep > 0.35 ? 'Слава доброго человека' : rep > 0.12 ? 'Хорошая слава' : rep < -0.35 ? 'Дурная слава' : rep < -0.12 ? 'О нём шепчутся' : '';
  const soc = [];
  if (pt) soc.push(pt === L ? `дружинник вождя ${esc(pt.name)}: получает плату и стоит за него` : `клиент ${esc(pt.name)}: тот выручил в голод, теперь ${a.sex === 'f' ? 'она' : 'он'} отдаёт часть заработка и поддержит его`);
  const pl1 = (n, a1, a2) => n % 10 === 1 && n % 100 !== 11 ? a1 : a2;
  if (cl) soc.push(a.role === 'leader' ? `содержит дружину: ${cl} ${cl % 10 > 1 && cl % 10 < 5 && (cl % 100 < 12 || cl % 100 > 14) ? 'человека' : 'человек'} на жалованье` : `покровитель ${cl} ${pl1(cl, 'клиента', 'клиентов')}`);
  if (repT) soc.push(repT.toLowerCase());
  if (a.age > 55 && g) soc.push('старейшина: голос весит больше');
  return `<p class="rel">${parts.map(t => t[0].toUpperCase() + t.slice(1)).join('. ')}.</p>${soc.length ? `<p class="rel">${soc.map((t, i) => i ? t : t[0].toUpperCase() + t.slice(1)).join('; ')}.</p>` : ''}`;
}
// where the person lives and with whom (Б1: house kind in words; Б3а: brewer role)
const HOUSE_PREP = { 'землянка': ['в своей землянке', 'в землянке'], 'изба': ['в своей избе', 'в избе'], 'мазанка': ['в своей мазанке', 'в мазанке'], 'длинный дом': ['в своём длинном доме', 'в длинном доме'], 'зал': ['в своём зале', 'в зале'] };
function houseTxt(a) {
  const hm = SIM.housemates(S, a);
  const brewNote = a.brewed !== undefined ? `<p class="rel">Пивовар: варит пиво на деревню с г.${Math.floor(a.brewed / 360)}.</p>` : '';
  if (!hm) return (a.group && S._g.get(a.group) && S._g.get(a.group).home ? `<p class="rel">${a.shelter ? 'Пока живёт в шалаше.' : 'Своего угла нет.'}</p>` : '') + brewNote;
  const o = hm.owner, f = a.sex === 'f';
  const word = (typeof SIM.houseWord === 'function' ? SIM.houseWord(hm.house) : '') || (hm.house.earth ? 'мазанка' : 'дом');
  const prep = HOUSE_PREP[word] || [`в своём доме (${word})`, `в доме (${word})`];
  const rel = !o ? '' : o === a ? '' : o.id === a.father ? 'отца' : o.id === a.mother ? 'матери' : a.id === o.father || a.id === o.mother ? (o.sex === 'f' ? 'дочери' : 'сына') : o.id === a.spouse ? (o.sex === 'f' ? 'жены' : 'мужа') : ((a.mother && o.mother === a.mother) || (a.father && o.father === a.father)) ? (o.sex === 'f' ? 'сестры' : 'брата') : '';
  const where = o === a ? `Живёт ${prep[0]}` : o ? `Живёт ${prep[1]} ${rel ? rel + ' ' : ''}${esc(o.name)}${a.lodger && !rel ? (f ? ', работницей' : ', работником') : ''}` : `Живёт ${prep[1]} без хозяина`;
  const names = hm.with.slice(0, 4).map(x => esc(x.name)), more = hm.with.length - names.length;
  const ks = hm.kids ? `${hm.kids} ${hm.kids === 1 ? 'малый ребёнок' : hm.kids < 5 ? 'малых ребёнка' : 'малых детей'}` : '';
  const people = [names.join(', ') + (more > 0 ? ` и ещё ${more}` : ''), ks].filter(Boolean).join(' и ');
  return `<p class="rel">${where}${people ? `, с ${f ? 'ней' : 'ним'}: ${people}` : ''}.</p>${brewNote}`;
}
// named ties with their cause: who is a friend, a rival, an enemy, and why
const BOND_ORDER = { enemy: 0, love: 1, sworn: 2, rival: 3, debt: 4, friend: 5, mentor: 6, pupil: 7 };
function bondsTxt(a) {
  const bs = Object.entries(a.bonds || {}).map(([id, b]) => [S._a.get(+id), b]).filter(([o]) => o).sort((x, y) => BOND_ORDER[x[1][0]] - BOND_ORDER[y[1][0]] || y[1][2] - x[1][2]);
  if (!bs.length) return '';
  return `<p class="rel"><b>Связи</b><br>${bs.map(([o, b]) => `${esc(o.name)} — ${esc(SIM.bondLabel(a, o, b[0]))}: ${esc(b[3])}, г. ${yr(b[1])}${evLink(b[5])}`).join('<br>')}</p>`;
}
function dailyPlanText(a) {
  const plan = (dayWatch || effectiveMode === 'days') && hasDailyView() && dailyRoutes.get(a.id);
  if (!plan || plan.kind === 'riverFish' || plan.kind === 'seaFish') return '';
  const label = { relocation: 'переселяется', caravan: 'едет с караваном', escape: 'уходит от родных мест', rite: 'идёт на обряд', delivery: 'несёт груз на склад', hay: 'на сенокосе', riverFish: 'рыбачит на реке', seaFish: 'в море на лодке' };
  const task = plan.blocked ? 'ждёт прохода' : label[plan.kind] || JOB[plan.kind];
  const doing = typeof SIM.routineDoing === 'function' ? SIM.routineDoing(plan, S.minute) : null;
  const nowWord = doing && SIM.LIFE_WORD && SIM.LIFE_WORD[doing] && doing !== 'work' && doing !== 'home' ? SIM.LIFE_WORD[doing] : '';
  const parts = [];
  if (task) parts.push(`Сегодня ${task}.${plan.commuteMinutes ? ` Дорога туда и обратно — ${plan.commuteMinutes} мин.` : ''}`);
  if (nowWord) parts.push(`Сейчас: ${esc(nowWord)}.`);
  return parts.length ? `<p class="rel">${parts.join(' ')}</p>` : '';
}

/* ---------- Ж4: Clickable House Card (SIM.houseView) & Village Plan Line ---------- */
let selHouse = null;

function selectedHouseObj() {
  if (!selHouse || !S || !S._g) return null;
  const g = S._g.get(selHouse.gid);
  if (!g || !g.houses) return null;
  const h = g.houses.find(x => x.id === selHouse.hid);
  return h ? { g, h } : null;
}

function pickHouseAt(wx, wy) {
  if (!S || !S.groups) return null;
  let best = null, bestD = Infinity;
  for (const g of S.groups) {
    if (!g.home || !g.houses) continue;
    for (const h of g.houses) {
      const fp = typeof houseFootprint === 'function' ? houseFootprint(h) : { width: 10, depth: 10 };
      const ang = typeof houseAngle2D === 'function' ? houseAngle2D(h, g) : (h.angle || 0);
      const dx = wx - h.x, dy = wy - h.y;
      const ca = Math.cos(-ang), sa = Math.sin(-ang);
      const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
      if (Math.abs(lx) <= fp.width * 0.5 + 1.8 && Math.abs(ly) <= fp.depth * 0.5 + 1.8) {
        const d = Math.hypot(dx, dy);
        if (d < bestD) { bestD = d; best = { gid: g.id, hid: h.id, h, g }; }
      }
    }
  }
  return best;
}

function selectHouseCard(gid, hid) {
  sel = null; follow = false; followVillage = directed = null;
  selHouse = { gid, hid };
  renderHouseCard();
}

function townPlanLine(g) {
  if (!g || !g.home || typeof SIM.planView !== 'function') return '';
  const pv = SIM.planView(S, g);
  const t = pv && pv.town;
  if (!t) return '';
  const plSt = n => n % 10 === 1 && n % 100 !== 11 ? 'улица' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'улицы' : 'улиц';
  const who = t.keeper ? `${esc(t.word)} ${t.keeperId ? `<button type="button" class="evlink" data-person="${t.keeperId}">${esc(t.keeper)}</button>` : esc(t.keeper)}` : esc(t.word);
  return `План ведёт ${who} (с г.${Math.floor((t.since || 0) / 360)}): ${t.streets} ${plSt(t.streets)}, занято ${t.held} из ${t.lots} участков.`;
}

function renderHouseCard() {
  const el = $('card');
  if (!selHouse || typeof SIM.houseView !== 'function') return;
  const hv = SIM.houseView(S, selHouse.gid, selHouse.hid);
  const obj = selectedHouseObj();
  if (!hv || !obj) { selHouse = null; el.innerHTML = EMPTY; return; }
  const title = (hv.word ? hv.word[0].toUpperCase() + hv.word.slice(1) : 'Дом');
  const yrB = Math.floor((hv.built || 0) / 360), yr0 = Math.floor((hv.yard0 || 0) / 360);
  const statusBits = [];
  if (obj.h.ruined) statusBits.push(obj.h.rotted ? 'развалины' : 'погорелец');
  else if (hv.worn) statusBits.push('обветшал');
  else statusBits.push(`стоит с г.${yrB}`);
  if (hv.gen > 1) statusBits.push(`${hv.gen}-й дом на дворе (двор с г.${yr0})`);
  if (hv.builder) statusBits.push(`строил ${esc(hv.builder)}`);

  const lotTxt = hv.lot
    ? `<p class="rel"><b>Участок №${hv.lot.id}</b> · ${hv.lot.street === 0 ? 'главная улица' : `улица ${hv.lot.street + 1}`}${hv.lot.by ? ` · отвёл ${esc(hv.lot.word || 'староста')} ${esc(hv.lot.by)} в г.${Math.floor((hv.lot.given || 0) / 360)}` : ` · отведён в г.${Math.floor((hv.lot.given || 0) / 360)}`}.</p>`
    : '';
  const peopleHtml = (hv.people && hv.people.length)
    ? `<p class="rel"><b>Живут (${hv.people.length}${hv.kids ? ` и ${hv.kids} ${hv.kids === 1 ? 'ребёнок' : hv.kids < 5 ? 'ребёнка' : 'детей'}` : ''}):</b> ${hv.people.map(p => `<button type="button" class="evlink" data-person="${p.id}">${esc(p.name)}</button> <small>(${p.age} л., ${esc(p.role)}${p.job && JOB[p.job] ? `, ${esc(JOB[p.job])}` : ''})</small>`).join(', ')}.</p>`
    : `<p class="rel">${hv.kids ? `Малых детей: ${hv.kids}.` : 'Сейчас дом пустует.'}</p>`;
  const roof = hv.roof;
  const roofHtml = roof
    ? `<p class="rel"><b>Крыша:</b> ${esc(roof.word)} (с г.${Math.floor((roof.since || 0) / 360)}).${roof.history && roof.history.length ? `<br><small>${roof.history.map(r => `г.${Math.floor((r.t || 0) / 360)} ${esc(r.atWord)} — ${esc(r.word)} (${esc(r.whyWord)})`).join('; ')}.</small>` : ''}</p>`
    : '';
  const outHtml = hv.out && hv.out.length ? `<p class="rel"><b>Во дворе:</b> ${esc(hv.out.join(', '))}.</p>` : '';
  const evHtml = hv.events && hv.events.length
    ? `<div class="rel"><b>События дома</b><ul>${hv.events.slice(-6).reverse().map(e => `<li>г.${Math.floor((e.t || 0) / 360)}: ${esc(e.text || e.what || '')}${e.id ? evLink(e.id) : ''}</li>`).join('')}</ul></div>`
    : '';

  el.innerHTML = `<h3>${esc(title)} · «${esc(hv.village)}»</h3>
    <p class="role">${statusBits.join(' · ')}.</p>
    ${lotTxt}
    ${hv.owner ? `<p class="rel"><b>Хозяин:</b> ${hv.ownerId ? `<button type="button" class="evlink" data-person="${hv.ownerId}">${esc(hv.owner)}</button>` : esc(hv.owner)}</p>` : ''}
    ${peopleHtml}
    ${roofHtml}
    ${outHtml}
    ${evHtml}
    <div class="fbtn"><button type="button" data-orbit="${selHouse.gid}">Облёт деревни</button><button type="button" data-vh="${selHouse.gid}">Как «${esc(hv.village)}» стала такой</button></div>`;
}

function card() {
  const el = $('card');
  if (!sel) {
    if (selHouse) renderHouseCard();
    else if (typeof selThing !== 'undefined' && selThing && typeof renderThingCard === 'function') renderThingCard();
    return;
  }
  selHouse = null;
  const a = S._a.get(sel);
  if (!a) { const gone = typeof goneCardHtml === 'function' ? goneCardHtml(sel) : ''; el.innerHTML = gone || `<p class="empty">Этого человека больше нет в живых или на острове. Выберите другого.</p>`; sel = null; return; }
  const g = a.group && S._g.get(a.group), boss = a.boss && S._a.get(a.boss), L = g && S._a.get(g.leader);
  const role = !g ? 'одиночка' : a.role === 'leader' ? `${g.home ? 'вождь' : 'вожак'} «${g.name}»` : a.role === 'lt' ? `${a.sex === 'f' ? 'старшая' : 'старший'} в «${g.name}», ${a.sex === 'f' ? 'помощница' : 'помощник'} вождя` : `${g.home ? (a.sex === 'f' ? 'общинница' : 'общинник') : 'в ватаге'} «${g.name}»`;
  const rel = Object.entries(a.trust).map(([id, v]) => [S._a.get(+id), v]).filter(([o]) => o);
  const fr = rel.filter(r => r[1] > .3).sort((x, y) => y[1] - x[1]).slice(0, 3).map(r => r[0].name);
  const en = rel.filter(r => r[1] < -.2).sort((x, y) => x[1] - y[1]).slice(0, 3).map(r => r[0].name);
  const life = (a.master ? ` · ${TITLE[a.master]}` : '') + (a.brewed !== undefined ? ' · пивовар' : '') + (g && g.home ? ` · ${JOB[a.job] || 'без дела'} · ${a.shel ? 'живёт в доме' : a.shelter ? 'живёт в шалаше' : 'без крыши'}` : g ? ' · кочует' : '');
  el.innerHTML = `<h3>${esc(a.name)}</h3><p class="role">${role}${boss && boss !== L ? `, подчиняется ${esc(boss.name)}` : ''}${life} · ${Math.floor(a.age)} ${Math.floor(a.age) % 10 === 1 && Math.floor(a.age) % 100 !== 11 ? 'год' : Math.floor(a.age) % 10 > 1 && Math.floor(a.age) % 10 < 5 && (Math.floor(a.age) % 100 < 12 || Math.floor(a.age) % 100 > 14) ? 'года' : 'лет'} · ${a.born === 'child' ? (a.sex === 'f' ? 'родилась здесь' : 'родился здесь') : a.born === 'out' ? (a.sex === 'f' ? 'пришла извне' : 'пришёл извне') : 'из первых поселенцев'}</p>
  ${typeof voiceCardHtml === 'function' ? voiceCardHtml(a) : ''}
  ${typeof captivePersonTxt === 'function' ? captivePersonTxt(a) : ''}
  ${typeof riverFishCardTxt === 'function' ? riverFishCardTxt(a) : ''}
  ${typeof seaFishCardTxt === 'function' ? seaFishCardTxt(a) : ''}
  <div class="traits">${traitRow('ambition', a.ambition, a)}${traitRow('coop', a.coop, a)}${traitRow('norm', a.norm, a)}${traitRow('skill', a.skill, a)}${traitRow('energy', a.energy, a)}${traitRow('status', SIM.statusLvl(a), a)}${traitRow('rep', SIM.repLvl(a), a)}${g && L && L !== a ? traitRow('res', a.res, a, false, true) : ''}</div>
  ${g && L && L !== a ? (() => { const why = SIM.resWhy(S, a), t = a.trust[L.id] || 0; return `<p class="why1">К вождю ${esc(L.name)}: ${t > 0.3 ? 'доверяет' : t > 0 ? 'скорее доверяет' : t > -0.2 ? 'присматривается' : 'не доверяет'}${why.length ? `. Недоволен${a.sex === 'f' ? 'а' : ''}: ${why.map(w => esc(w[0]) + evLink(w[1])).join('; ')}` : ''}.</p>`; })() : ''}
  ${a.war ? (() => { const w = (S.wars || []).find(x => x.id === a.war), B = w && S._g.get(w.def); return `<p class="rel">${w && w.phase === 'march' ? `Идёт в поход на «${esc(B ? B.name : '?')}»` : 'Возвращается из похода'}.</p>`; })() : ''}
  ${g && g.home && g.wsrc ? `<p class="rel">Вода: ${g.wsrc.kind === 'well' ? 'свой колодец' : g.wsrc.kind === 'spring' ? 'родник' : 'река'}, ${Math.round(g.wd)} шагов${g.wNeed ? `, воду носят ${g.wNeed} ${g.wNeed % 10 === 1 && g.wNeed % 100 !== 11 ? 'человек' : g.wNeed % 10 > 1 && g.wNeed % 10 < 5 && (g.wNeed % 100 < 12 || g.wNeed % 100 > 14) ? 'человека' : 'человек'}` : ''}${g.dirty > 0.35 ? '; вода нечистая, люди чаще болеют' : ''}${g.thirst ? '; <b style="color:var(--red)">воды нет</b>' : ''}.</p>` : g && g.home && !g.wsrc ? '<p class="rel"><b style="color:var(--red)">В деревне нет воды.</b></p>' : ''}
  ${g && g.home && ((g.pots || 0) >= 1 || (g.cloth || 0) >= 1 || (g.goats || 0) >= 0.5 || g.fboats) ? `<p class="rel">Хозяйство: ${[(g.goats || 0) >= 0.5 ? `${Math.round(g.goats)} коз` : '', g.fboats ? `${g.fboats} ${g.fboats === 1 ? 'рыбацкая лодка' : g.fboats < 5 ? 'рыбацкие лодки' : 'рыбацких лодок'}` : '', (g.pots || 0) >= 1 ? `горшков ${Math.round(g.pots)}` : '', (g.cloth || 0) >= 1 ? `тканей ${Math.round(g.cloth)}` : ''].filter(Boolean).join(', ')}${(g.cloth || 0) >= g.members.length * 0.5 ? '. Тёплая одежда: зимой болеют реже' : ''}${(g.pots || 0) >= g.members.length * 0.5 ? '. Есть посуда: запасы хранятся дольше, воду носить легче' : ''}.</p>` : ''}
  ${famTxt(a, g, L)}
  ${houseTxt(a)}
  ${homeTxt(a, g)}
  ${faithTxt(a, g)}
  ${witnessTxt(a, g)}
  ${yardHtml(a)}
  ${a._day ? `<p class="rel">${esc(SIM.dayWords(a))}</p>` : ''}
  ${dailyPlanText(a)}
  ${bondsTxt(a)}
  ${a.goals && a.goals.length ? `<div class="rel"><b>Цели и дуги</b>${arcsHtml(a.goals, true)}</div>` : ''}
  ${a.feud && !a.feud.done ? `<p class="rel"><b>Ждёт мести</b> за ${esc(a.feud.rel)} ${esc(a.feud.v)}: ${a.feud.personal ? esc(a.feud.Lname) : `«${esc(a.feud.gname)}»`}.</p>` : ''}
  ${typeof heroPersonActs === 'function' ? heroPersonActs(a) : ''}
  <div class="fbtn"><button id="cfollow" aria-pressed="${follow}">${follow ? 'Не следить' : followVillage ? 'Следить за деревней' : 'Следить'}</button>${g && g.home ? `<button data-orbit="${g.id}">Облёт деревни</button><button data-vh="${g.id}">Как «${esc(g.name)}» стала такой</button>` : ''}</div>
  ${a.bio && a.bio.length > 1 ? `<details class="chron1"><summary>Летопись жизни · ${arcOf({ bio: a.bio })}</summary>${storyText({ bio: a.bio }, true)}</details>` : ''}
  ${a.load > 0.3 ? `<p class="rel">${a.haul ? 'Несёт на склад' : 'Набирает груз'}: ${goodsTxt(a.load, a.lk)}.</p>` : ''}
  ${a.car ? `<p class="rel">${a.car.phase === 'go' ? `Везёт ${goodsTxt(a.car.qx, a.car.x)} в «${esc((S._g.get(a.car.to) || {}).name || '?')}»` : `Возвращается домой: везёт ${goodsTxt(a.car.qy, a.car.y)}${a.car.failed ? ' (сделка сорвалась, товар назад)' : ''}`}. Караванов за жизнь: ${a.trades || 0}.</p>` : a.trades ? `<p class="rel">Купец: караванов за жизнь ${a.trades}.</p>` : ''}
  ${g && g.land === 'private' ? (() => { const nf = g.fields.filter(f => f.owner === a.id).length; return `<p class="rel">${nf ? `Владеет ${nf} ${nf === 1 ? 'полем' : 'полями'} из ${g.fields.length}.` : a.job === 'farm' ? 'Безземельный: батрачит на чужом поле за малую долю урожая.' : 'Своей земли нет.'}</p>`; })() : ''}
  ${a.debt ? (() => { const cr = S._a.get(a.cred); return `<p class="rel">${a.bond ? '<b style="color:var(--red)">В кабале.</b> ' : ''}Должен ${Math.round(a.debt)} ${cr ? esc(cr.name) : ''}${a.rate ? ` под ${pct(a.rate)}% годовых` : ' без процентов: вера запрещает рост'}${a.bond ? '; почти всё сверх пропитания уходит кредитору' : ''}.</p>`; })() : ''}
  ${a.loans ? (() => { const debtors = S.agents.filter(o => o.cred === a.id && o.debt); return `<p class="rel">Ростовщик: выдал займов ${a.loans}, сейчас должны ${debtors.length} чел. на ${Math.round(debtors.reduce((s2, o) => s2 + o.debt, 0))}${debtors.some(o => o.bond) ? `, в кабале ${debtors.filter(o => o.bond).length}` : ''}.</p>`; })() : ''}
  <p class="rel">Запас: ${a.wealth.toFixed(1)}.${a.made ? ` Сделал орудий: ${a.made}.` : ''} ${fr.length ? `Доверяет: ${esc(fr.join(', '))}. ` : ''}${en.length ? `Враждует: ${esc(en.join(', '))}.` : ''}${(a.intr || 0) > 2 ? ' Плетёт интриги против лидера.' : ''}</p>`;
}
const TOG = [['landPriv', 'Частная земля разрешена', 'Иначе поля всегда общие и не переходят по наследству'], ['assembly', 'Вече разрешено', 'Иначе решения всегда принимает вождь или монарх'], ['coin', 'Монета разрешена', 'Иначе торговля остаётся меновой, а богатство гниёт'], ['usury', 'Проценты по займам разрешены', 'Иначе в долг дают без роста, и кабалы нет']];
function syncCtls() {
  $('ctls').innerHTML = CTL.map(([k, l, p]) => `<div class="ctl"><label for="c-${k}">${l}<output id="o-${k}">${pct(S.params[k])}%</output></label><p>${p}</p><input type="range" id="c-${k}" min="0" max="1" step="0.05" value="${S.params[k]}"></div>`).join('')
    + TOG.map(([k, l, p]) => `<div class="ctl"><label class="chk" style="color:var(--ink)" for="c-${k}"><input type="checkbox" id="c-${k}" ${(S.params[k] ?? 1) >= 0.5 ? 'checked' : ''}>${l}</label><p>${p}</p></div>`).join('');
  function setParam(k, value) {
    S.params[k] = value;
    mainRunner.reset(); routineWorld = null; projection = chronicle = directed = null;
  }
  for (const [k] of CTL) $('c-' + k).addEventListener('input', e => { setParam(k, +e.target.value); $('o-' + k).textContent = pct(S.params[k]) + '%'; });
  for (const [k] of TOG) $('c-' + k).addEventListener('change', e => { setParam(k, e.target.checked ? 1 : 0); });
}
// ИВ3 «Время слушается игрока»: the player's own pause. Only the player lifts it (▶ on the panel, «Начать жить»); closing a card,
// a letter or a window leaves it. A stop the game made itself (a question, a scene) ends when its window closes (49-pace campGiveBack).
let heldByPlayer = false;
function holdTime(on) { heldByPlayer = !!on; if (on) CAMP_SPEED.ran = false; }
// after a window the game opened: time goes on, unless the player had paused it
function resumeTime() { lastStop = performance.now(); if (!heldByPlayer) { if (!playing) CAMP_SPEED.k = 1; playing = true; } syncPlay(); return playing; } // the pace is gathered from 1× (49-pace)
const goWord = (word = 'Жить дальше') => heldByPlayer ? 'Закрыть' : word;
// a card of the chronicle: it gives back the time it took. Opened while time ran — closing lets it run again; opened on a
// pause — closing keeps the pause. A card the game opened itself (focusFromGame) ends a fast run; one the player opened
// to read does not (ИВ3: opening information does not change the tempo).
let focusResume = false, focusGame = false, nextFocusGame = false;
function focusStart(pause) { if ($('focus').hidden) { focusResume = !!pause && playing; focusGame = nextFocusGame; } nextFocusGame = false; }
function focusFromGame(e) { nextFocusGame = true; focus(e, true); }
function focusGoWord() { return focusResume && !playing && !heldByPlayer ? 'Дальше' : 'Закрыть'; }
// close the card: the time as it was before it
function endFocus() { const r = focusResume; focusResume = focusGame = false; const q = typeof choiceUnder === 'function' && focusEv ? CHOICE.open : null; closeFocus(); if (q != null) { CHOICE.open = q; if (choiceUnder(true)) return false; } if (r) resumeTime(); else syncPlay(); return r; }
function syncPlay() { $('play').textContent = playing ? 'Пауза' : 'Пуск'; if (focusEv && $('go')) $('go').textContent = focusGoWord(); }


