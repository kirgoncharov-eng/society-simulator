/* ---------- В1 «Мои слова» и тайны Ш3 (движок — 58-oaths.js, 58-secret.js, 57-rumor.js) ---------- */
// Pure UI layer reading only SIM.heroOaths, SIM.heroSecrets, SIM.heroRumors, SIM.knowsEv, S.intentResults, S.dayIntents.
// Never mutates S directly, never reveals hidden witnesses via secretOf, and never links to unknown events.
const OATH_UI = {
  rev: 0,
  form: null,       // { mode: 'oath'|'reveal'|'tell', to, k, v, days, open, secret, rumor }
  confirmOff: null, // oath id awaiting two-step break confirmation
  highlight: null,  // oath id briefly highlighted after clicking map badge or person card link
  last: null,       // { id, kind, to, oathId, label, t } — last submitted oath/reveal/tell command
  pinBox: null,
  pins: new Map(),
  cacheKey: '',
  cacheVal: null
};

const OATH_SEAL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.1 2.2 3-.4.8 2.9 2.7 1.3-.9 2.9 1.6 2.5-2.3 1.9.1 3-3 .4-1.6 2.5-2.5-1.6-2.5 1.6-1.6-2.5-3-.4.1-3L2.7 14.4l1.6-2.5-.9-2.9 2.7-1.3.8-2.9 3 .4z"/><circle cx="12" cy="12" r="3.5"/></svg>';

function oathDayWord(n) {
  const a = Math.abs(Math.round(n));
  const d = a % 10, h = a % 100;
  return `${a} ${d === 1 && h !== 11 ? 'день' : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'дня' : 'дней'}`;
}

function oathFmtM(v) {
  return typeof measW === 'function' ? measW(v) : `${String(Math.round(v * 10) / 10).replace('.', ',')} мер`;
}

function oathCanKnowEv(evId) {
  if (!evId || !S) return false;
  if (typeof SIM.knowsEv === 'function' && !SIM.knowsEv(S, evId)) return false;
  return typeof visibleEvent === 'function' ? !!visibleEvent(evId) : true;
}

function oathWhyBtn(evId, label) {
  if (!oathCanKnowEv(evId)) return '';
  return `<button type="button" class="oath-why-btn" data-ev="${evId}" title="Открыть событие в летописи">${esc(label || 'Почему')} ↗</button>`;
}

function oathHeroView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroOaths !== 'function') return null;
  const k = `${S.tick}|${S.hero?.id}|${(S.oaths || []).length}|${(S.deals || []).length}|${(S.hero?.promises || []).length}|${S.evId || 0}`;
  if (OATH_UI.cacheKey === k && OATH_UI.cacheVal) return OATH_UI.cacheVal;
  OATH_UI.cacheKey = k;
  OATH_UI.cacheVal = SIM.heroOaths(S);
  return OATH_UI.cacheVal;
}

function oathSecretsView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroSecrets !== 'function') return [];
  return SIM.heroSecrets(S) || [];
}

function oathRumorsView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroRumors !== 'function') return [];
  return SIM.heroRumors(S) || [];
}

function oathRenderKey() {
  if (!S || !heroOn()) return '';
  const rKeys = S.intentResults ? Object.keys(S.intentResults).length : 0;
  const oState = (S.oaths || []).map(o => `${o.id}:${o.st}:${o.due ?? ''}:${(o.was || []).length}`).join(',');
  return `${S.tick}|${oState}|${(S.secretsP || []).length}|${(S.rumors || []).length}|${rKeys}|${OATH_UI.rev}|${OATH_UI.confirmOff || ''}|${OATH_UI.last ? OATH_UI.last.id : ''}`;
}

function oathCanPayKeep(o) {
  if (!o || o.src !== 'oath' || o.st !== 'open') return false;
  if (o.k === 'grain') return true;
  if (o.k === 'spring') return !!o.act; // what was promised in winter (58-winter-camp)
  if (o.k === 'vow') {
    const raw = (S.oaths || []).find(x => x.id === o.id);
    if (raw && raw.what) return raw.what.do === 'grain';
    return /зерна/.test(o.text || '');
  }
  return false;
}

function oathLastStatus(filterTo) {
  const L = OATH_UI.last;
  if (!L || !S) return null;
  if (filterTo != null && L.to !== filterTo) return null;
  const res = S.intentResults && Object.hasOwn(S.intentResults, L.id) ? S.intentResults[L.id] : null;
  if (res) {
    if (!res.result) return { tone: 'neutral', text: 'Отменено.' };
    if (!res.result.ok) return { tone: 'bad', text: res.result.why || 'Не удалось выполнить.', raw: true };
    if (L.kind === 'oath') return { tone: 'good', text: `Слово дано${res.result.wit ? ` при свидетелях (${res.result.wit})` : ' с глазу на глаз'}.` };
    if (L.kind === 'oathkeep') return { tone: 'good', text: 'Слово сдержано.' };
    if (L.kind === 'oathoff') return { tone: 'warn', text: 'Вы отказались от слова.' };
    if (L.kind === 'reveal') return { tone: 'good', text: 'Тайна доверена.' };
    if (L.kind === 'tell') return { tone: 'good', text: 'Весть пересказана.' };
    return { tone: 'good', text: 'Исполнено.' };
  }
  if ((S.dayIntents || []).some(d => d.id === L.id && d.status === 'draft')) {
    return { tone: 'pending', text: `${L.label}: ждёт рассвета.` };
  }
  return null;
}

function oathPersonLink(id, fallbackName) {
  if (id != null && S._a && S._a.has(id) && typeof personBtn === 'function') return personBtn(id);
  return esc(fallbackName || '—');
}

function oathWasHtml(o, isHeroGiven) {
  if (!o.was || !o.was.length) return '';
  const items = o.was.map(w => {
    const nm = w.name || (SIM.personOf(S, w.id) || {}).name || '?';
    const dt = w.t != null ? ` (${SIM.date(w.t, S.climate)})` : '';
    if (w.side === 'by') {
      const p = w.id != null ? SIM.personOf(S, w.id) : null;
      const h = heroA();
      const parentWord = isHeroGiven && h && (h.father === w.id ? 'слово отца · ' : h.mother === w.id ? 'слово матери · ' : '');
      return `<span class="oath-inh-tag">${esc(parentWord)}перешло от ${esc(nm)}${esc(dt)}</span>`;
    }
    return `<span class="oath-inh-tag">кому: перешло от ${esc(nm)}${esc(dt)}</span>`;
  });
  return `<div class="oath-was">${items.join(' ')}</div>`;
}

function oathWitnessesHtml(o) {
  const wit = Array.isArray(o.wit) ? o.wit : [];
  if (wit.length) {
    return `<span class="oath-meta-item"><b>Свидетели (${wit.length}):</b> ${wit.map(w => oathPersonLink(w.id, w.name)).join(', ')}</span>`;
  }
  if (o.k === 'grain') return '<span class="oath-meta-item is-priv">С глазу на глаз (тайна на двоих)</span>';
  if (o.k === 'silence') return '<span class="oath-meta-item is-priv">Наедине</span>';
  return '';
}

function oathDueHtml(o) {
  if (o.dueIn == null) return '';
  const urgent = o.st === 'open' && o.dueIn <= 7;
  const txt = o.dueIn <= 0 ? 'срок сегодня' : `ещё ${oathDayWord(o.dueIn)}`;
  return `<span class="oath-due${urgent ? ' is-urgent' : ''}">${urgent ? '⚠ Срок близко · ' : ''}${esc(txt)}</span>`;
}

function oathRowHtml(o, bucket) {
  const h = heroA();
  const urgent = bucket !== 'done' && o.dueIn != null && o.dueIn <= 7;
  const isHi = OATH_UI.highlight === o.id;
  const isConfirm = OATH_UI.confirmOff === o.id && o.src === 'oath' && o.st === 'open';
  const sideHtml = bucket === 'given'
    ? (o.toName ? `кому: ${oathPersonLink(o.to, o.toName)}` : '')
    : bucket === 'owed'
      ? (o.byName ? `от кого: ${oathPersonLink(o.by, o.byName)}` : '')
      : `${o.by === h?.id ? 'вы' : oathPersonLink(o.by, o.byName)} → ${o.to === h?.id ? 'вам' : oathPersonLink(o.to, o.toName)}`;

  const stCls = o.st === 'kept' ? 'is-kept' : o.st === 'broken' ? 'is-broken' : o.st === 'freed' ? 'is-freed' : 'is-void';
  const whyEvs = bucket === 'done'
    ? [oathWhyBtn(o.endEv, 'Итог'), oathWhyBtn(o.ev, 'Начало')].filter(Boolean).join(' ')
    : oathWhyBtn(o.ev, 'Почему');

  let actsHtml = '';
  if (bucket === 'given' && o.src === 'oath' && o.st === 'open') {
    const canKeep = oathCanPayKeep(o);
    const pendingKeep = (S.dayIntents || []).some(d => d.status === 'draft' && d.kind === 'oathkeep' && d.args?.id === o.id);
    const pendingOff = (S.dayIntents || []).some(d => d.status === 'draft' && d.kind === 'oathoff' && d.args?.id === o.id);
    if (isConfirm) {
      const wLen = (o.wit || []).length;
      const warnTxt = wLen
        ? `Это нарушение слова. ${o.toName || 'Получатель'} затаит обиду, а свидетели (${wLen}) запомнят и станут меньше верить вам.`
        : o.k === 'silence'
          ? `Это нарушение слова молчать. ${o.toName || 'Собеседник'} затаит обиду и перестанет вам верить.`
          : `Это нарушение слова. ${o.toName || 'Получатель'} затаит обиду, и добрая слава пострадает.`;
      actsHtml = `<div class="oath-warn-box">
        <p>${esc(warnTxt)}</p>
        <div class="oath-warn-acts">
          <button type="button" class="oath-btn is-danger" data-oath-off-yes="${o.id}">Да, отказаться</button>
          <button type="button" class="oath-btn" data-oath-off-no>Оставить в силе</button>
        </div>
      </div>`;
    } else {
      actsHtml = `<div class="oath-row-acts">
        ${canKeep ? `<button type="button" class="oath-btn is-main" data-oath-keep="${o.id}"${pendingKeep ? ' disabled' : ''}>${pendingKeep ? (o.act ? 'Сделаете на рассвете' : 'Отдадите на рассвете') : esc(o.act || 'Отдать')}</button>` : ''}
        <button type="button" class="oath-btn is-quiet" data-oath-off="${o.id}"${pendingOff ? ' disabled' : ''}>${pendingOff ? 'Отказ на рассвете' : 'Отказаться'}</button>
        ${whyEvs}
      </div>`;
    }
  } else if (whyEvs) {
    actsHtml = `<div class="oath-row-acts">${whyEvs}</div>`;
  }

  return `<li class="oath-item${urgent ? ' is-urgent' : ''}${isHi ? ' is-hi' : ''}" data-oath-id="${esc(String(o.id))}">
    <div class="oath-top">
      <span class="oath-kind">${esc(o.kindWord || o.k)}</span>
      ${bucket === 'done' ? `<span class="oath-st ${stCls}">${esc(o.stWord || o.st)}</span>` : oathDueHtml(o)}
    </div>
    <p class="oath-text">${esc(o.text || '')}</p>
    ${sideHtml ? `<div class="oath-side">${sideHtml}</div>` : ''}
    ${oathWasHtml(o, bucket === 'given')}
    <div class="oath-meta">
      ${bucket !== 'done' ? oathWitnessesHtml(o) : ''}
      ${bucket !== 'done' && o.inhWord ? `<span class="oath-meta-item"><b>При смерти:</b> ${esc(o.inhWord)}</span>` : ''}
      ${bucket !== 'done' && o.tip ? `<span class="oath-meta-item">${esc(o.tip)}</span>` : ''}
      ${bucket === 'done' && o.why ? `<span class="oath-meta-item">${esc(o.why)}</span>` : ''}
    </div>
    ${actsHtml}
  </li>`;
}

function heroSecretsRumorsHtml() {
  const secrets = oathSecretsView();
  const rumors = oathRumorsView();
  if (!secrets.length && !rumors.length) return '';

  const secHtml = secrets.length ? `<div class="oath-subsec">
    <h5 class="oath-subhead">Ваши тайны <small>${secrets.length}</small></h5>
    <ul class="oath-list">${secrets.map(f => {
      const dt = f.since != null ? SIM.date(f.since, S.climate) : '';
      const dueIn = f.due != null ? f.due - S.tick : null;
      const silUrg = dueIn != null && dueIn <= 7;
      return `<li class="oath-item oath-sec-item${silUrg ? ' is-urgent' : ''}">
        <div class="oath-top">
          <span class="oath-kind">Тайна</span>
          ${dt ? `<span class="oath-date">${esc(dt)}</span>` : ''}
        </div>
        <p class="oath-text">${esc(f.text)}</p>
        <div class="oath-meta">
          ${f.fromName ? `<span class="oath-meta-item"><b>От кого:</b> ${oathPersonLink(f.from, f.fromName)}</span>` : '<span class="oath-meta-item">Вы участник этого дела</span>'}
          ${f.silence ? `<span class="oath-due${silUrg ? ' is-urgent' : ''}">Слово молчать до ${esc(SIM.dateTo(f.due, S.climate))}${dueIn != null ? ` (${dueIn <= 0 ? 'до конца дня' : `ещё ${oathDayWord(dueIn)}`})` : ''}</span>` : ''}
        </div>
      </li>`;
    }).join('')}</ul>
  </div>` : '';

  const rumHtml = rumors.length ? `<div class="oath-subsec">
    <h5 class="oath-subhead">Дошедшие вести <small>${rumors.length}</small></h5>
    <ul class="oath-list">${rumors.map(r => {
      const ageTxt = r.age <= 0 ? 'сегодня' : `${oathDayWord(r.age)} назад`;
      return `<li class="oath-item oath-rum-item">
        <div class="oath-top">
          <span class="oath-kind">${r.confirmed ? 'Подтверждённая весть' : 'Слух'}</span>
          <span class="oath-date">${esc(ageTxt)}</span>
        </div>
        <p class="oath-text">«${esc(r.text)}»</p>
        <div class="oath-meta">
          ${r.fromName ? `<span class="oath-meta-item"><b>От кого:</b> ${oathPersonLink(r.from, r.fromName)}</span>` : ''}
          ${!r.confirmed ? '<span class="oath-meta-item is-priv">Не подтверждено — может оказаться правдой</span>' : ''}
        </div>
      </li>`;
    }).join('')}</ul>
  </div>` : '';

  return `<div class="oath-sh3">${secHtml}${rumHtml}</div>`;
}

function heroOathsHtml() {
  const V = oathHeroView();
  if (!V) return '';
  const secrets = oathSecretsView();
  const rumors = oathRumorsView();
  const urgentCount = V.given.filter(o => o.dueIn != null && o.dueIn <= 7).length;
  const st = oathLastStatus(null);
  const stHtml = st ? `<p class="oath-status tone-${st.tone}">${st.raw ? `<b>Отказ:</b> ${esc(st.text)}` : esc(st.text)}</p>` : '';

  return `<section class="rel hero-oaths-panel" id="heroOathsPanel" aria-label="Мои слова">
    <div class="oath-panel-head">
      <div>
        <h4>Мои слова</h4>
        <span class="oath-cap">в силе ${V.open} из ${V.max}${urgentCount ? ` · <b class="oath-urg-pill">срок близко: ${urgentCount}</b>` : ''}</span>
      </div>
      <span class="oath-seal-ico" aria-hidden="true">${OATH_SEAL_SVG}</span>
    </div>
    ${stHtml}
    <div class="oath-subsec">
      <h5 class="oath-subhead">Вы дали слово <small>${V.given.length}</small></h5>
      ${V.given.length
        ? `<ul class="oath-list">${V.given.map(o => oathRowHtml(o, 'given')).join('')}</ul>`
        : '<p class="note oath-empty">Пока вы никому не давали слова. Нажмите на жителя на карте, чтобы дать слово.</p>'}
    </div>
    <div class="oath-subsec">
      <h5 class="oath-subhead">Вам дали слово <small>${V.owed.length}</small></h5>
      ${V.owed.length
        ? `<ul class="oath-list">${V.owed.map(o => oathRowHtml(o, 'owed')).join('')}</ul>`
        : '<p class="note oath-empty">Вам пока никто не давал слова.</p>'}
    </div>
    <div class="oath-subsec">
      <h5 class="oath-subhead">Кончившиеся слова <small>${V.done.length}</small></h5>
      ${V.done.length
        ? `<ul class="oath-list">${V.done.map(o => oathRowHtml(o, 'done')).join('')}</ul>`
        : '<p class="note oath-empty">Кончившихся слов пока нет.</p>'}
    </div>
    ${heroSecretsRumorsHtml()}
    ${!secrets.length && !rumors.length ? '<p class="note oath-sh3-hint">Слово с глазу на глаз становится тайной на двоих — она и дошедшие слухи появятся здесь.</p>' : ''}
  </section>`;
}

/* ----- Person card: one-line summary + «Дать слово» / «Доверить тайну» / «Пересказать весть» ----- */
function oathPersonLineHtml(a) {
  const V = oathHeroView(), h = heroA();
  if (!V || !h || !a || a.id === h.id) return '';
  const given = V.given.filter(o => o.to === a.id);
  const owed = V.owed.filter(o => o.by === a.id);
  if (!given.length && !owed.length) return '';

  const lines = [];
  if (given.length) {
    const first = given[0], urg = given.some(o => o.dueIn != null && o.dueIn <= 7);
    const more = given.length > 1 ? ` и ещё ${given.length - 1}` : '';
    lines.push(`<div class="oath-card-line${urg ? ' is-urgent' : ''}">
      <span><b>Вы дали ${a.sex === 'f' ? 'ей' : 'ему'} слово:</b> ${esc(first.text)}${more}${first.dueIn != null ? ` (${first.dueIn <= 0 ? 'срок сегодня' : `ещё ${oathDayWord(first.dueIn)}`})` : ''}</span>
      <button type="button" class="oath-link" data-oaths-open="${esc(String(first.id))}">Мои слова ↗</button>
    </div>`);
  }
  if (owed.length) {
    const first = owed[0], urg = owed.some(o => o.dueIn != null && o.dueIn <= 7);
    const more = owed.length > 1 ? ` и ещё ${owed.length - 1}` : '';
    lines.push(`<div class="oath-card-line${urg ? ' is-urgent' : ''}">
      <span><b>${a.sex === 'f' ? 'Она дала' : 'Он дал'} вам слово:</b> ${esc(first.text)}${more}${first.dueIn != null ? ` (${first.dueIn <= 0 ? 'срок сегодня' : `ещё ${oathDayWord(first.dueIn)}`})` : ''}</span>
      <button type="button" class="oath-link" data-oaths-open="${esc(String(first.id))}">Мои слова ↗</button>
    </div>`);
  }
  return `<div class="oath-card-lines">${lines.join('')}</div>`;
}

function oathSilenceWarningFor(secretId, toId) {
  const V = oathHeroView();
  if (!V || secretId == null) return '';
  const sil = V.given.find(o => o.k === 'silence' && o.st === 'open' && o.secret === secretId);
  if (!sil || sil.to === toId) return '';
  const nm = sil.toName || 'собеседнику';
  const due = sil.due != null ? ` до ${SIM.dateTo(sil.due, S.climate)}` : '';
  return `Вы дали слово молчать об этой тайне (${nm}${due})! Разглашение нарушит слово и наживёт врага.`;
}

function oathPersonFormHtml(a, V, stHtml) {
  const f = OATH_UI.form;
  if (!f || f.to !== a.id) return '';
  const secrets = oathSecretsView();
  const rumors = oathRumorsView();
  const visit = typeof SIM.visitView === 'function' ? SIM.visitView(S, a.id) : null;
  const visitHint = visit && !visit.ok
    ? `<p class="oath-visit-hint is-warn">${esc(visit.why)}.</p>`
    : visit && !visit.here && visit.gname
      ? `<p class="oath-visit-hint">Придётся сходить в «${esc(visit.gname)}» (${String(visit.km).replace('.', ',')} км) — устанете.</p>`
      : '';

  if (f.mode === 'oath') {
    const kinds = (V && V.kinds) || [];
    const curK = kinds.some(x => x.k === f.k) ? f.k : (kinds[0] ? kinds[0].k : 'grain');
    f.k = curK;
    const spec = kinds.find(x => x.k === curK) || { k: 'grain', word: 'слово отдать зерно', grain: [0.5, 60], days: [7, 720] };
    const minD = spec.days ? spec.days[0] : 7, maxD = spec.days ? spec.days[1] : 720;
    const minG = spec.grain ? spec.grain[0] : 0.5, maxG = spec.grain ? spec.grain[1] : 60;

    let fields = '';
    if (curK === 'silence') {
      if (f.secret == null && secrets.length) f.secret = secrets[0].id;
      fields = secrets.length ? `
        <label class="oath-field"><span>О какой тайне</span>
          <select data-of="secret">${secrets.map(s => `<option value="${s.id}"${s.id === f.secret ? ' selected' : ''}>${esc(s.text)}</option>`).join('')}</select>
        </label>
        <label class="oath-field"><span>Срок, дней <small>(${minD}–${maxD})</small></span>
          <input type="number" step="1" data-of="days" value="${esc(String(f.days ?? 30))}">
          <div class="oath-chips">${[14, 30, 60, 120].map(d => `<button type="button" class="oath-chip${Number(f.days) === d ? ' on' : ''}" data-of-set="days:${d}">${d} дн.</button>`).join('')}</div>
        </label>
        <p class="oath-form-note">Слово молчать даётся наедине и кончается само, когда выйдет срок.</p>`
        : '<p class="oath-form-note">У вас пока нет тайн, о которых можно дать слово молчать.</p>';
    } else {
      fields = `
        <label class="oath-field"><span>Сколько зерна, мер <small>(${String(minG).replace('.', ',')}–${maxG})</small></span>
          <input type="number" step="0.5" data-of="v" value="${esc(String(f.v ?? 3))}">
          <div class="oath-chips">${[2, 5, 10, 20].map(v => `<button type="button" class="oath-chip${Number(f.v) === v ? ' on' : ''}" data-of-set="v:${v}">${v} м.</button>`).join('')}</div>
        </label>
        <label class="oath-field"><span>Срок, дней <small>(${minD}–${maxD})</small></span>
          <input type="number" step="1" data-of="days" value="${esc(String(f.days ?? 30))}">
          <div class="oath-chips">${[10, 14, 30, 90, 180].map(d => `<button type="button" class="oath-chip${Number(f.days) === d ? ' on' : ''}" data-of-set="days:${d}">${d} дн.</button>`).join('')}</div>
        </label>
        <div class="oath-field"><span>Как дать слово</span>
          <div class="oath-seg" role="group" aria-label="Свидетели">
            <button type="button" class="oath-seg-btn${f.open ? ' on' : ''}" data-of-set="open:1">При свидетелях</button>
            <button type="button" class="oath-seg-btn${!f.open ? ' on' : ''}" data-of-set="open:0">С глазу на глаз</button>
          </div>
          <small class="oath-form-note">${f.open ? 'Соседи услышат слово и запомнят, сдержали ли вы его.' : 'Знают только вы двое. Уговор станет тайной.'}</small>
        </div>`;
    }

    const canSend = curK !== 'silence' || secrets.length > 0;
    return `<div class="oath-form" data-oath-form="oath">
      <div class="oath-form-head"><b>Дать слово ${esc(SIM.nameCase(a, 'dative'))}</b><button type="button" class="oath-x" data-oath-close aria-label="Закрыть">×</button></div>
      ${stHtml || ''}${visitHint}
      ${kinds.length > 1 ? `<div class="oath-field"><span>Вид слова</span>
        <div class="oath-seg">${kinds.map(x => `<button type="button" class="oath-seg-btn${x.k === curK ? ' on' : ''}" data-of-set="k:${x.k}">${esc(x.word)}</button>`).join('')}</div>
      </div>` : ''}
      ${fields}
      <div class="oath-form-acts">
        <button type="button" class="oath-btn is-main" data-oath-submit="oath"${canSend ? '' : ' disabled'}>Дать слово</button>
        <button type="button" class="oath-btn" data-oath-close>Отмена</button>
      </div>
    </div>`;
  }

  if (f.mode === 'reveal') {
    if (f.secret == null && secrets.length) f.secret = secrets[0].id;
    const warn = oathSilenceWarningFor(f.secret, a.id);
    return `<div class="oath-form" data-oath-form="reveal">
      <div class="oath-form-head"><b>Доверить тайну ${esc(SIM.nameCase(a, 'dative'))}</b><button type="button" class="oath-x" data-oath-close aria-label="Закрыть">×</button></div>
      ${stHtml || ''}${visitHint}
      ${secrets.length ? `<label class="oath-field"><span>Какую тайну открыть</span>
        <select data-of="secret">${secrets.map(s => `<option value="${s.id}"${s.id === f.secret ? ' selected' : ''}>${esc(s.text)}</option>`).join('')}</select>
      </label>` : '<p class="oath-form-note">Известных тайн пока нет.</p>'}
      ${warn ? `<div class="oath-warn-box"><p>⚠ ${esc(warn)}</p></div>` : ''}
      <div class="oath-form-acts">
        <button type="button" class="oath-btn${warn ? ' is-danger' : ' is-main'}" data-oath-submit="reveal"${secrets.length ? '' : ' disabled'}>${warn ? 'Всё равно доверить' : 'Доверить тайну'}</button>
        <button type="button" class="oath-btn" data-oath-close>Отмена</button>
      </div>
    </div>`;
  }

  if (f.mode === 'tell') {
    if (f.rumor == null && rumors.length) f.rumor = rumors[0].id;
    const matchedSecret = secrets.find(s => s.rumor === f.rumor);
    const warn = matchedSecret ? oathSilenceWarningFor(matchedSecret.id, a.id) : '';
    return `<div class="oath-form" data-oath-form="tell">
      <div class="oath-form-head"><b>Пересказать весть ${esc(SIM.nameCase(a, 'dative'))}</b><button type="button" class="oath-x" data-oath-close aria-label="Закрыть">×</button></div>
      ${stHtml || ''}${visitHint}
      ${rumors.length ? `<label class="oath-field"><span>Какую весть пересказать</span>
        <select data-of="rumor">${rumors.map(r => `<option value="${r.id}"${r.id === f.rumor ? ' selected' : ''}>${esc(r.text)}</option>`).join('')}</select>
      </label>` : '<p class="oath-form-note">Дошедших вестей пока нет.</p>'}
      ${warn ? `<div class="oath-warn-box"><p>⚠ ${esc(warn)}</p></div>` : ''}
      <div class="oath-form-acts">
        <button type="button" class="oath-btn${warn ? ' is-danger' : ' is-main'}" data-oath-submit="tell"${rumors.length ? '' : ' disabled'}>${warn ? 'Всё равно пересказать' : 'Пересказать весть'}</button>
        <button type="button" class="oath-btn" data-oath-close>Отмена</button>
      </div>
    </div>`;
  }

  return '';
}

function oathPersonSectionHtml(a) {
  const V = oathHeroView(), h = heroA();
  if (!V || !h || !a || a.id === h.id) return '';
  if (OATH_UI.form && OATH_UI.form.to === a.id && OATH_UI.last && OATH_UI.last.to === a.id && OATH_UI.last.t >= (OATH_UI.form.openedAt ?? -1)) {
    const res = S.intentResults && Object.hasOwn(S.intentResults, OATH_UI.last.id) ? S.intentResults[OATH_UI.last.id] : null;
    if (res && res.result && res.result.ok) OATH_UI.form = null;
  }
  const line = oathPersonLineHtml(a);
  const secrets = oathSecretsView();
  const rumors = oathRumorsView();
  const st = oathLastStatus(a.id);
  const stHtml = st ? `<p class="oath-status tone-${st.tone}">${st.raw ? `<b>Отказ:</b> ${esc(st.text)}` : esc(st.text)}</p>` : '';
  const canGive = !!V.can && a.age >= 14;
  const openMode = OATH_UI.form && OATH_UI.form.to === a.id ? OATH_UI.form.mode : '';

  const btns = [];
  if (canGive) {
    btns.push(`<button type="button" class="oath-btn${openMode === 'oath' ? ' is-main' : ''}" data-oath-open="oath:${a.id}">Дать слово</button>`);
  }
  if (secrets.length) {
    btns.push(`<button type="button" class="oath-btn${openMode === 'reveal' ? ' is-main' : ''}" data-oath-open="reveal:${a.id}">Доверить тайну</button>`);
  }
  if (rumors.length) {
    btns.push(`<button type="button" class="oath-btn${openMode === 'tell' ? ' is-main' : ''}" data-oath-open="tell:${a.id}">Пересказать весть</button>`);
  }

  if (!line && !btns.length && !stHtml) return '';
  return `<div class="ci-sec ci-oath-sec">
    <h4 class="ci-kicker">Слово и тайны</h4>
    ${line}
    ${openMode ? '' : stHtml}
    ${btns.length ? `<div class="oath-card-btns">${btns.join('')}</div>` : ''}
    ${oathPersonFormHtml(a, V, stHtml)}
  </div>`;
}

/* ----- Navigate to «Мои слова» panel ----- */
function openOathsPanel(highlightId) {
  if (!heroOn()) return;
  OATH_UI.highlight = highlightId != null ? highlightId : null;
  OATH_UI.rev++;
  if (typeof openHeroPane === 'function') openHeroPane();
  else {
    document.body.classList.remove('drawer-closed');
    if (typeof heroRender === 'function') heroRender(true);
  }
  requestAnimationFrame(() => {
    const panel = $('heroOathsPanel');
    if (!panel) return;
    const row = highlightId != null ? panel.querySelector(`[data-oath-id="${CSS.escape(String(highlightId))}"]`) : null;
    (row || panel).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  });
}

/* ----- Queueing oath / reveal / tell orders through day-boundary queue ----- */
async function oathQueueOrder(kind, args, label, meta) {
  if (!heroOn()) return false;
  const id = `h${S.tick}-${++HERO_UI.cmd}-${(S.evId || 0) % 997}`;
  const view = await mainRunner.queueIntent({ id, day: S.tick, revision: 1, kind, args });
  OATH_UI.last = { id, kind, to: meta?.to ?? args.to ?? null, oathId: meta?.oathId ?? args.id ?? null, label, t: S.tick };
  OATH_UI.rev++;
  if (view) {
    (S.heroOrders || (S.heroOrders = [])).push([id, label]);
    if (S.heroOrders.length > 40) S.heroOrders.shift();
    HERO_UI.msg = `Записано: ${label}. Решится на рассвете.`;
    HERO_UI.msgT = S.tick;
  } else {
    HERO_UI.msg = 'Это сейчас не сделать.';
    HERO_UI.msgT = S.tick;
  }
  if (typeof heroRender === 'function') heroRender(true);
  if (sel != null && typeof card === 'function') card();
  if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
  return !!view;
}

/* ----- Map pins: small badge over each person the hero gave an open word to (2D and 3D) ----- */
function oathPinsWanted() {
  const V = oathHeroView();
  if (!V || !V.given.length) return [];
  if (typeof titleActiveNow === 'function' && titleActiveNow()) return [];
  if (typeof effectiveMode !== 'undefined' && effectiveMode === 'centuries') return [];
  const byTo = new Map();
  for (const o of V.given) {
    if (o.to == null || !S._a || !S._a.has(o.to)) continue;
    const cur = byTo.get(o.to);
    const urg = o.dueIn != null && o.dueIn <= 7;
    if (!cur) byTo.set(o.to, { to: o.to, id: o.id, name: o.toName || S._a.get(o.to).name, list: [o], urgent: urg, minDue: o.dueIn });
    else {
      cur.list.push(o);
      if (urg) cur.urgent = true;
      if (o.dueIn != null && (cur.minDue == null || o.dueIn < cur.minDue)) { cur.minDue = o.dueIn; cur.id = o.id; }
    }
  }
  return [...byTo.values()];
}

function oathPersonWorldPos(id) {
  if (typeof V3 !== 'undefined' && V3.on && V3.actors) {
    const act = V3.actors.get(id);
    if (act && !act.hidden) return { x: act.x, y: act.z };
  }
  if (typeof D !== 'undefined' && D.has(id)) {
    const d = D.get(id);
    if (d) return { x: d.x, y: d.y };
  }
  const a = S && S._a && S._a.get(id);
  return a ? { x: a.x, y: a.y } : null;
}

function oathPinsFrame() {
  requestAnimationFrame(oathPinsFrame);
  if (typeof plate === 'undefined' || !plate) return;
  const want = oathPinsWanted();
  if (!want.length && !OATH_UI.pins.size) return;
  if (!OATH_UI.pinBox) {
    OATH_UI.pinBox = document.createElement('div');
    OATH_UI.pinBox.className = 'oath-pins';
    OATH_UI.pinBox.setAttribute('aria-label', 'Слова на карте');
    plate.appendChild(OATH_UI.pinBox);
  }
  const keep = new Set(want.map(w => w.to));
  for (const [k, el] of OATH_UI.pins) {
    if (!keep.has(k)) { el.remove(); OATH_UI.pins.delete(k); }
  }
  for (const w of want) {
    let el = OATH_UI.pins.get(w.to);
    const tip = `${w.name}: ${w.list.map(o => o.text).join('; ')}${w.minDue != null ? ` (ещё ${oathDayWord(Math.max(0, w.minDue))})` : ''} — открыть «Мои слова»`;
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'oath-pin';
      el.innerHTML = OATH_SEAL_SVG + '<i class="oath-pin-cnt"></i>';
      OATH_UI.pinBox.appendChild(el);
      OATH_UI.pins.set(w.to, el);
    }
    el.classList.toggle('is-urgent', w.urgent);
    el.dataset.oathsOpen = String(w.id);
    el.title = tip;
    el.setAttribute('aria-label', tip);
    const cnt = el.querySelector('.oath-pin-cnt');
    if (cnt) {
      cnt.textContent = w.list.length > 1 ? String(w.list.length) : '';
      cnt.hidden = w.list.length <= 1;
    }
    const pos = oathPersonWorldPos(w.to);
    if (!pos) { el.style.visibility = 'hidden'; continue; }
    let sx, sy;
    if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
      const v = new THREE.Vector3(pos.x, Math.max(0, gh(pos.x, pos.y)) + 8.6, pos.y).project(V3.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.04 || Math.abs(v.y) > 1.04) { el.style.visibility = 'hidden'; continue; }
      sx = (v.x + 1) / 2 * plate.clientWidth;
      sy = (1 - v.y) / 2 * plate.clientHeight;
    } else if (typeof cv !== 'undefined' && typeof T !== 'undefined') {
      const r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
      sx = (pos.x * T.k + T.ox) / k;
      sy = (pos.y * T.k + T.oy) / k - 14;
    } else {
      el.style.visibility = 'hidden';
      continue;
    }
    if (sx < 12 || sx > plate.clientWidth - 12 || sy < 12 || sy > plate.clientHeight - 12) {
      el.style.visibility = 'hidden';
      continue;
    }
    el.style.visibility = '';
    el.style.left = `${Math.round(sx)}px`;
    el.style.top = `${Math.round(sy)}px`;
  }
}
requestAnimationFrame(oathPinsFrame);

/* ----- Event handlers ----- */
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-oaths-open],[data-oath-open],[data-oath-close],[data-of-set],[data-oath-submit],[data-oath-keep],[data-oath-off],[data-oath-off-yes],[data-oath-off-no]');
  if (!t || !S || !heroOn()) return;
  const ds = t.dataset, h = heroA();
  if (!h) return;

  if (ds.oathsOpen !== undefined) {
    openOathsPanel(ds.oathsOpen ? (Number.isFinite(+ds.oathsOpen) ? +ds.oathsOpen : ds.oathsOpen) : null);
    return;
  }
  if (ds.oathOpen) {
    const [mode, toStr] = ds.oathOpen.split(':'), to = +toStr;
    if (playing) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); }
    if (OATH_UI.form && OATH_UI.form.to === to && OATH_UI.form.mode === mode) {
      OATH_UI.form = null;
    } else {
      const secrets = oathSecretsView(), rumors = oathRumorsView();
      OATH_UI.form = {
        mode, to, k: 'grain', v: 3, days: 30, open: true, openedAt: S.tick,
        secret: secrets[0] ? secrets[0].id : null,
        rumor: rumors[0] ? rumors[0].id : null
      };
    }
    OATH_UI.rev++;
    if (typeof card === 'function') card();
    return;
  }
  if (ds.oathClose !== undefined) {
    OATH_UI.form = null;
    OATH_UI.rev++;
    if (typeof card === 'function') card();
    return;
  }
  if (ds.ofSet && OATH_UI.form) {
    const [k, val] = ds.ofSet.split(':');
    if (k === 'open') OATH_UI.form.open = val === '1';
    else if (k === 'k') OATH_UI.form.k = val;
    else OATH_UI.form[k] = Number(val);
    OATH_UI.rev++;
    if (typeof card === 'function') card();
    return;
  }
  if (ds.oathSubmit && OATH_UI.form) {
    const f = OATH_UI.form, toA = S._a.get(f.to);
    const toName = toA ? toA.name : 'соседу';
    if (ds.oathSubmit === 'oath') {
      const days = Math.round(Number(f.days));
      if (f.k === 'silence') {
        const secret = Number(f.secret);
        oathQueueOrder('oath', { by: h.id, to: f.to, k: 'silence', secret, days }, `слово молчать (${toName})`, { to: f.to });
      } else {
        const v = Math.round(Number(f.v) * 10) / 10;
        oathQueueOrder('oath', { by: h.id, to: f.to, k: 'grain', v, days, open: !!f.open }, `дать слово ${toName} (${oathFmtM(v)})`, { to: f.to });
      }
      return;
    }
    if (ds.oathSubmit === 'reveal') {
      const id = Number(f.secret);
      oathQueueOrder('reveal', { by: h.id, to: f.to, id }, `доверить тайну (${toName})`, { to: f.to });
      OATH_UI.form = null;
      return;
    }
    if (ds.oathSubmit === 'tell') {
      const id = Number(f.rumor);
      oathQueueOrder('tell', { by: h.id, to: f.to, id }, `пересказать весть (${toName})`, { to: f.to });
      OATH_UI.form = null;
      return;
    }
  }
  if (ds.oathKeep) {
    const id = +ds.oathKeep, V = oathHeroView();
    const o = V && V.given.find(x => x.id === id);
    if (!o) return;
    oathQueueOrder('oathkeep', { by: h.id, to: o.to, id: o.id }, `сдержать слово (${o.toName || ''})`, { to: o.to, oathId: o.id });
    return;
  }
  if (ds.oathOff) {
    OATH_UI.confirmOff = +ds.oathOff;
    OATH_UI.rev++;
    if (typeof heroRender === 'function') heroRender(true);
    return;
  }
  if (ds.oathOffNo !== undefined) {
    OATH_UI.confirmOff = null;
    OATH_UI.rev++;
    if (typeof heroRender === 'function') heroRender(true);
    return;
  }
  if (ds.oathOffYes) {
    const id = +ds.oathOffYes, V = oathHeroView();
    const o = V && V.given.find(x => x.id === id);
    OATH_UI.confirmOff = null;
    oathQueueOrder('oathoff', { by: h.id, id }, `отказаться от слова${o && o.toName ? ` (${o.toName})` : ''}`, { to: o?.to, oathId: id });
    return;
  }
});

document.addEventListener('input', ev => {
  const t = ev.target;
  if (!t || !t.dataset || !t.dataset.of || !OATH_UI.form) return;
  const k = t.dataset.of;
  if (k === 'v' || k === 'days') OATH_UI.form[k] = t.value === '' ? '' : Number(t.value);
  else if (k === 'secret' || k === 'rumor') OATH_UI.form[k] = Number(t.value);
});

document.addEventListener('change', ev => {
  const t = ev.target;
  if (!t || !t.dataset || !t.dataset.of || !OATH_UI.form) return;
  const k = t.dataset.of;
  if (k === 'secret' || k === 'rumor') {
    OATH_UI.form[k] = Number(t.value);
    OATH_UI.rev++;
    if (typeof card === 'function') card();
  }
});
