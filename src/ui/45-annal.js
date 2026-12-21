/* ---------- Летопись: хроника читается погодно, как летописный свод ---------- */
// The same events, told the way an annal tells them: «Лето 14-е» heads each year, the year's entries run in their own
// order with the season named once («Осенью…», «Той же осенью…»), quiet years are noted («В лета 9–11-е тихо было»),
// and a great event carries its reason after «ибо». The clock time and the icons stay in the event card, not here.
const ANNAL_SEASON = [['Зимою', 'Той же зимою'], ['Весною', 'Той же весною'], ['Летом', 'Тем же летом'], ['Осенью', 'Той же осенью']];
const annalOrd = y => `${y}-е`;
const ANNAL_SEASON_WORD = [/(^|\s)(зимой|зимою)(?=[\s,.:]|$)/, /(^|\s)(весной|весною)(?=[\s,.:]|$)/, /(^|\s)летом(?=[\s,.:]|$)/, /(^|\s)осенью(?=[\s,.:]|$)/];
// a share in words, as a chronicler counts it, not a percent
function annalShare(n) { n = +n; return n < 8 ? 'малую долю' : n < 15 ? 'десятину' : n < 22 ? 'пятую часть' : n < 30 ? 'четверть' : n < 42 ? 'треть' : n < 62 ? 'половину' : 'большую часть'; }
const ANNAL_RULE = [[/купеческая олигархия/g, 'власть богатых купцов'], [/теократия/g, 'власть жрецов'], [/торговая республика/g, 'купеческое вече'], [/вечевая республика/g, 'вече'], [/военная деспотия/g, 'власть одного с дружиной'], [/наследственное княжество/g, 'княжество с наследником'], [/феодальное княжество/g, 'княжество с вассалами'], [/держава данников/g, 'держава, что берёт дань']];
// the event's own words, told as a chronicler: no season twice, no percents, no «→»
function annalText(e, text, season) {
  let t = String(text || '').replace(/\s*→\s*/g, ' — отныне ').replace(/(\d+)\s?%/g, (m, n) => annalShare(n)).trim();
  if (season != null) t = t.replace(ANNAL_SEASON_WORD[season], '$1').replace(/\s{2,}/g, ' ');
  for (const [re, w] of ANNAL_RULE) t = t.replace(re, w);
  return t;
}
// the same thing in several villages in one season is told once: «в «А», «Б» и ещё в трёх деревнях режут скот»
const ANNAL_PLACE = /(^|\s)(в|у|из|к берегу) «([^»]+)»/i;
function annalPattern(t) {
  const m = ANNAL_PLACE.exec(t); if (!m || (t.match(/«/g) || []).length !== 1) return null;
  return t.slice(0, m.index) + m[1] + m[2] + ' \u0000' + t.slice(m.index + m[0].length);
}
function annalPlaces(prep, names) {
  const q = names.map(n => `«${n}»`);
  if (q.length > 4) return `${prep} ${q.slice(0, 3).join(', ')} и ещё ${prep === 'в' ? 'в' : prep} ${q.length - 3} ${q.length - 3 < 5 ? 'деревнях' : 'деревнях'}`;
  return `${prep} ${q.slice(0, -1).join(', ')} и ${q[q.length - 1]}`;
}
function annalAgeAt(y) {
  const v = SIM.ageView ? SIM.ageView(S) : null;
  if (!v || !v.ages) return null;
  let cur = null;
  for (const a of v.ages) if (a.year != null && a.year <= y) cur = a;
  return cur;
}
// the first word stays capital when it is a name (of someone in the event, or a quoted village)
function annalLower(e, text) {
  const t = String(text || '').trim();
  const first = (/^[^\s:,.«]+/.exec(t) || [''])[0];
  if (!first || t[0] === '«') return t;
  const names = new Set((e.who || []).map(id => { const p = SIM.personOf(S, id); return p && p.name; }).filter(Boolean));
  if (names.has(first) || (S.lins && Object.values(S.lins).some(l => l && l.n === first))) return t;
  // a lone capital word that is not a common noun is likely a name too («Ремир нарушает…»)
  if (S._a && S.agents.some(a => a.name === first)) return t;
  return t[0].toLowerCase() + t.slice(1);
}
const ANNAL_WHY = new Set(['coup', 'regime', 'law', 'famine', 'quit', 'collapse', 'exile', 'succession', 'state', 'merge', 'alliance', 'gov', 'well', 'schism', 'revolt', 'emigr', 'case']);
function annalWhy(e) {
  if (!e.why || !ANNAL_WHY.has(e.type)) return '';
  const w = annalText(e, String(e.why).split(/[;.]/)[0].trim());
  if (w && String(e.text || '').toLowerCase().includes(w.toLowerCase())) return ''; // the reason is already told
  return w && w.length < 140 ? ` <span class="ann-why">— ибо ${esc(annalLower(e, w))}</span>` : '';
}
// souls on the island at the end of a year: the monthly count keeps the last sixty years
function annalSouls(y) {
  const h = S.hist && S.hist.pop; if (!h || !h.length) return null;
  const i = 12 * y + 11 - (Math.floor(S.tick / 30) - h.length);
  return i >= 0 && i < h.length ? { n: h[i], was: i >= 12 ? h[i - 12] : null } : null;
}
function annalYearHead(y) {
  const age = annalAgeAt(y), souls = annalSouls(y);
  const sw = souls ? `душ ${souls.n}${souls.was != null && souls.was !== souls.n ? ` (${souls.n > souls.was ? 'прибыло' : 'убыло'} ${Math.abs(souls.n - souls.was)})` : ''}` : '';
  return `<h4 class="annal-h"><span>Лето ${annalOrd(y)}</span>${age && age.year === y ? `<small>начало: ${esc(age.name)}</small>` : ''}${sw ? `<small class="ann-souls">${sw}</small>` : ''}</h4>`;
}
// list: events newest first (as the feed keeps them); tagOf(e) → a short tag or ''
function annalHtml(list, tagOf) {
  if (!list.length) return '';
  const years = new Map();
  for (const e of list) { const y = Math.floor(SIM.eventTime(e) / SIM.DAY_MINUTES / 360); if (!years.has(y)) years.set(y, []); years.get(y).push(e); }
  const ys = [...years.keys()].sort((a, b) => b - a), out = [];
  ys.forEach((y, yi) => {
    const evs = years.get(y).slice().sort((a, b) => SIM.eventTime(a) - SIM.eventTime(b));
    // one entry per thing: the same deed in several villages in one season is told once, and «ряд расторгнут» goes
    // with the breach it follows from
    const items = [], groups = new Map(), breach = new Set();
    for (const e of evs) { const m = /^(\S+) нарушает ряд/.exec(e.text || ''); if (m) breach.add(m[1] + '|' + Math.floor(SIM.eventTime(e) / SIM.DAY_MINUTES)); }
    for (const e of evs) {
      const day = Math.floor(SIM.eventTime(e) / SIM.DAY_MINUTES), s = SIM.seasonOf(day, S.climate);
      const m = /расторгнут: нарушил[аи]? (\S+)$/.exec(String(e.text || '').replace(/\.$/, ''));
      if (m && breach.has(m[1] + '|' + day)) continue;
      const t = annalText(e, e.text, e.type === 'era' ? null : s), pat = !isMajor(e) && e.type !== 'era' ? annalPattern(t) : null;
      const key = pat && s + '|' + pat;
      if (key && groups.has(key)) { const it = groups.get(key); const nm = ANNAL_PLACE.exec(t)[3]; if (!it.places.includes(nm)) it.places.push(nm); continue; }
      const it = { e, s, t, pat, places: pat ? [ANNAL_PLACE.exec(t)[3]] : null };
      if (key) groups.set(key, it);
      items.push(it);
    }
    const SAME = s => [ANNAL_SEASON[s][1], 'И', 'Тогда же', 'И ещё'];
    let lastS = -1, k = 0, parts0 = 0;
    const parts = items.map(({ e, s, t, pat, places }) => {
      const era0 = e.type === 'era';
      const lead = s !== lastS ? ANNAL_SEASON[s][0] : SAME(s)[k++ % 4];
      if (s !== lastS) k = 0;
      if (!era0) lastS = s;
      const tag = tagOf ? tagOf(e) : '';
      const big = isMajor(e) || e.type === 'era';
      const era = e.type === 'era' && /^Годы\s/.test(e.text || '');
      const told = pat && places.length > 1 ? pat.replace(/(в|у|из|к берегу) \u0000/i, (m0, prep) => annalPlaces(prep, places)) : t;
      const body = era ? esc(String(e.text).replace(/^Годы/, 'Минули годы')).replace(/\.$/, '') : `${lead} ${esc(annalLower(e, told)).replace(/\.$/, '')}${annalWhy(e)}`;
      const first = !parts0++;
      const causeBtn = typeof sceneCauseLinkHtml === 'function' ? sceneCauseLinkHtml(e) : '';
      return `<button class="ann${big ? ' big' : ''}" data-event="${e.id}">${first ? `<span class="cap">${body[0]}</span>${body.slice(1)}` : body}.${tag ? ` <b class="story-tag">${tag}</b>` : ''}</button>${causeBtn}`;
    });
    out.push(`<li class="annal-y">${annalYearHead(y)}<p class="annal">${parts.join(' ')}</p></li>`);
    const next = ys[yi + 1];
    if (next != null && y - next > 1) {
      const a = next + 1, b = y - 1;
      out.push(`<li class="annal-quiet">${a === b ? `В лето ${annalOrd(a)}` : `В лета ${a}–${annalOrd(b)}`} ничего памятного не записано.</li>`);
    }
  });
  return out.join('');
}
