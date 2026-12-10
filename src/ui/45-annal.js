/* ---------- Летопись: хроника читается погодно, как летописный свод ---------- */
// The same events, told the way an annal tells them: «Лето 14-е» heads each year, the year's entries run in their own
// order with the season named once («Осенью…», «Той же осенью…»), quiet years are noted («В лета 9–11-е тихо было»),
// and a great event carries its reason after «ибо». The clock time and the icons stay in the event card, not here.
const ANNAL_SEASON = [['Зимою', 'Той же зимою'], ['Весною', 'Той же весною'], ['Летом', 'Тем же летом'], ['Осенью', 'Той же осенью']];
const annalOrd = y => `${y}-е`;
function annalAgeAt(y) {
  const v = SIM.ageView ? SIM.ageView(S) : null;
  if (!v || !v.ages) return null;
  let cur = null;
  for (const a of v.ages) if (a.year != null && a.year <= y) cur = a;
  return cur;
}
// the first word stays capital when it is a name (of someone in the event, or a quoted village)
function annalLower(e, text) {
  const t = String(text || '').replace(/\s*→\s*/g, ' — отныне ').trim();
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
  const w = String(e.why).split(/[;.]/)[0].trim();
  return w && w.length < 140 ? ` <span class="ann-why">— ибо ${esc(annalLower(e, w))}</span>` : '';
}
function annalYearHead(y) {
  const age = annalAgeAt(y);
  return `<h4 class="annal-h"><span>Лето ${annalOrd(y)}</span>${age && age.year === y ? `<small>начало: ${esc(age.name)}</small>` : ''}</h4>`;
}
// list: events newest first (as the feed keeps them); tagOf(e) → a short tag or ''
function annalHtml(list, tagOf) {
  if (!list.length) return '';
  const years = new Map();
  for (const e of list) { const y = Math.floor(SIM.eventTime(e) / SIM.DAY_MINUTES / 360); if (!years.has(y)) years.set(y, []); years.get(y).push(e); }
  const ys = [...years.keys()].sort((a, b) => b - a), out = [];
  ys.forEach((y, yi) => {
    const evs = years.get(y).slice().sort((a, b) => SIM.eventTime(a) - SIM.eventTime(b));
    let lastS = -1, k = 0, parts0 = 0;
    const parts = evs.map(e => {
      const s = SIM.seasonOf(Math.floor(SIM.eventTime(e) / SIM.DAY_MINUTES), S.climate);
      const era0 = e.type === 'era';
      const lead = s !== lastS ? ANNAL_SEASON[s][0] : (k++ % 2 ? 'И' : ANNAL_SEASON[s][1]);
      if (!era0) lastS = s;
      const tag = tagOf ? tagOf(e) : '';
      const big = isMajor(e) || e.type === 'era';
      const era = e.type === 'era' && /^Годы\s/.test(e.text || '');
      const body = era ? esc(String(e.text).replace(/^Годы/, 'Минули годы')).replace(/\.$/, '') : `${lead} ${esc(annalLower(e, e.text)).replace(/\.$/, '')}${annalWhy(e)}`;
      const first = !parts0++;
      return `<button class="ann${big ? ' big' : ''}" data-event="${e.id}">${first ? `<span class="cap">${body[0]}</span>${body.slice(1)}` : body}.${tag ? ` <b class="story-tag">${tag}</b>` : ''}</button>`;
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
