/* ---------- В3 «Уклад, управляющие и итог сезона» (движок — src/engine/58-daylife.js, Ш6) ---------- */
// Pure UI layer reading only SIM.heroDaylife(S), SIM.daylifeBusy(S, id), SIM.dayIntentView(S, id) and S.dayIntents.
// Never mutates S directly, never auto-enables any rule on open, never pauses time for the season summary card.

const DAYLIFE_UI = {
  rev: 0,
  open: false,          // <details> open state in Hero pane
  journalOpen: false,   // current-season journal <details> open state
  drafts: {},           // { aid: '2,0', lodge: '1,5', pick_yard: '12', ... }
  last: null,           // { id, scope: 'pane'|'person', who, rule, duty, label, t }
  seenSeasonKey: null,  // `${heroId}:${season.key}` — already shown once for this hero
  dismissedKey: null,   // `${heroId}:${season.key}` — closed by user
  forceShowKey: null,   // `${heroId}:${season.key}` — reopened manually from Hero pane
  collapsed: false,     // season summary card collapsed state
  reportBox: null,
  reportDomKey: ''
};

const DAYLIFE_DUTY_DESC = {
  yard: 'постой, просьбы соседей о зерне и поле исполу (свою землю в залог не отдаёт)',
  work: 'заказы мастеру и поручения отнести весть',
  build: 'просьбы о брёвнах, продажа лишнего леса общине и надзор на стройке'
};

const DAYLIFE_STEWARD_WARN = 'Человек решает по своему разумению, может ошибиться и взять часть заработка.';

const DAYLIFE_RULE_GROUPS = [
  { title: 'Сезон и дела', rules: ['repeat', 'orders', 'foreman'] },
  { title: 'Двор, хлеб и постой', rules: ['aid', 'lodge', 'noLoan', 'noPawn', 'guests', 'share'] },
  { title: 'Брёвна и стройка', rules: ['timber', 'sell'] }
];

function resetDaylifeUi() {
  DAYLIFE_UI.drafts = {};
  DAYLIFE_UI.last = null;
  DAYLIFE_UI.seenSeasonKey = null;
  DAYLIFE_UI.dismissedKey = null;
  DAYLIFE_UI.forceShowKey = null;
  DAYLIFE_UI.collapsed = false;
  DAYLIFE_UI.reportDomKey = '';
  if (DAYLIFE_UI.reportBox) DAYLIFE_UI.reportBox.hidden = true;
}

function daylifeView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroDaylife !== 'function') return null;
  return SIM.heroDaylife(S);
}

function daylifeFmtGenM(v) {
  const r = Math.round((v || 0) * 10) / 10;
  const s = String(r).replace('.', ',');
  if (r !== Math.round(r)) return `${s} меры`;
  const m10 = r % 10, m100 = r % 100;
  return `${s} ${m10 === 1 && m100 !== 11 ? 'меры' : 'мер'}`;
}

function daylifeFmtSignedM(v) {
  const r = Math.round((v || 0) * 10) / 10;
  if (Math.abs(r) < 0.05) return 'без перемен';
  const sign = r > 0 ? '+' : '−';
  const abs = Math.abs(r);
  const word = typeof measW === 'function' ? measW(abs) : `${String(abs).replace('.', ',')} мер`;
  return `${sign}${word}`;
}

function daylifeFmtSignedLogs(v) {
  const r = Math.round((v || 0) * 10) / 10;
  if (Math.abs(r) < 0.05) return '';
  const sign = r > 0 ? '+' : '−';
  const abs = Math.abs(r);
  const str = String(abs).replace('.', ',');
  const w = abs !== Math.round(abs) ? 'воза' : abs % 10 === 1 && abs % 100 !== 11 ? 'воз' : abs % 10 > 1 && abs % 10 < 5 && (abs % 100 < 12 || abs % 100 > 14) ? 'воза' : 'возов';
  return `${sign}${str} ${w}`;
}

function daylifeDraftMatches(kindCheck) {
  return (S && S.dayIntents || []).find(d => d.status === 'draft' && d.kind === 'daylife' && kindCheck(d.args || {})) || null;
}

function daylifeIntentResult(id) {
  if (!id || !S) return null;
  if (typeof SIM.dayIntentView === 'function') return SIM.dayIntentView(S, id);
  if (S.intentResults && Object.hasOwn(S.intentResults, id)) return S.intentResults[id];
  return (S.dayIntents || []).find(d => d.id === id) || null;
}

function daylifeLastFeedback(scope, filterWho) {
  const L = DAYLIFE_UI.last;
  if (!L || !S) return null;
  if (scope && L.scope !== scope) return null;
  if (filterWho != null && L.who !== filterWho) return null;
  const view = daylifeIntentResult(L.id);
  if (!view) return null;
  if (view.status === 'draft') {
    return { tone: 'wait', text: `Ждёт рассвета: ${L.label}.`, id: L.id, draft: true };
  }
  if (view.status === 'cancelled' || !view.result) {
    return { tone: 'neutral', text: 'Отменено.' };
  }
  if (!view.result.ok) {
    // Print refusal from dayIntentView(S, id).result.why verbatim as required by В3
    return { tone: 'bad', text: view.result.why || 'Не удалось выполнить.', raw: true };
  }
  return { tone: 'good', text: `Исполнено: ${L.label}.` };
}

function daylifeRenderKey() {
  if (!S || typeof heroOn !== 'function' || !heroOn()) return '';
  const dl = daylifeView();
  if (!dl) return '';
  const rSig = dl.rules.map(r => `${r.rule}:${r.on ? 1 : 0}:${r.limit ?? ''}`).join(',');
  const sSig = dl.stewards.map(s => `${s.duty}:${s.id ?? ''}`).join(',');
  const seaSig = dl.season ? `${dl.season.key}:${dl.season.lines.length}` : '';
  const curSig = `${dl.current.length}`;
  const drSig = (S.dayIntents || []).filter(d => d.status === 'draft' && d.kind === 'daylife').map(d => d.id).join(',');
  const lastView = DAYLIFE_UI.last ? daylifeIntentResult(DAYLIFE_UI.last.id) : null;
  const lastSig = lastView ? `${DAYLIFE_UI.last.id}:${lastView.status}:${lastView.result ? (lastView.result.ok ? '1' : lastView.result.why) : ''}` : '';
  return `${rSig}|${sSig}|${seaSig}|${curSig}|${drSig}|${lastSig}|${DAYLIFE_UI.rev}`;
}

/* ----- 1. Candidate villagers for steward duty ----- */
function daylifeStewardCandidates(a) {
  if (!S || !a || a.group == null) return [];
  const g = S._g && S._g.get(a.group);
  if (!g || !g.members) return [];
  const out = [];
  for (const id of g.members) {
    const m = S._a && S._a.get(id);
    if (!m || m.id === a.id || m.dead || m.age < 16 || m.captive || m.thrall) continue;
    const busy = typeof SIM.daylifeBusy === 'function' ? !!SIM.daylifeBusy(S, m.id) : false;
    out.push({ m, busy, trust: (m.trust && m.trust[a.id]) || 0 });
  }
  out.sort((x, y) => (Number(x.busy) - Number(y.busy)) || (y.trust - x.trust) || x.m.id - y.m.id);
  return out;
}

/* ----- 2. Decision line formatting (marks error & taken > 0) ----- */
function daylifeLineHtml(l) {
  const badges = [];
  if (l.error) badges.push('<span class="dl-tag is-err">Просчёт</span>');
  if (l.taken > 0) {
    const tTxt = typeof measW === 'function' ? measW(l.taken) : `${String(l.taken).replace('.', ',')} мер`;
    const byA = l.by != null && S && S._a && S._a.get(l.by);
    const verb = byA && byA.sex === 'f' ? 'Взяла' : 'Взял';
    badges.push(`<span class="dl-tag is-skim">${verb} себе ${esc(tTxt)}</span>`);
  }
  if (l.k === 'business') {
    badges.push('<span class="dl-tag is-biz">Своё дело</span>');
  }
  const dateStr = l.t != null && typeof SIM.date === 'function' ? SIM.date(l.t, S.climate) : '';
  const cls = l.error || l.taken > 0 ? 'dl-line is-alert' : 'dl-line';
  const text = l.text || (l.profit != null ? `Итог дела: ${daylifeFmtSignedM(l.profit)}` : '');
  return `<li class="${cls}">
    <div class="dl-line-top">${badges.join('')}${dateStr ? `<small class="dl-dt">${esc(dateStr)}</small>` : ''}</div>
    <span class="dl-line-txt">${esc(text)}</span>
  </li>`;
}

/* ----- 3. Hero Pane section: Rules, Stewards & Current Season Journal ----- */
function heroDaylifeHtml(a, g) {
  if (!S || !a || !heroOn() || typeof SIM.heroDaylife !== 'function') return '';
  const dl = daylifeView();
  if (!dl) return '';
  const onRules = dl.rules.filter(r => r.on).length;
  const activeStewards = dl.stewards.filter(s => s.id != null).length;
  const pendingCnt = (S.dayIntents || []).filter(d => d.status === 'draft' && d.kind === 'daylife').length;
  const fb = daylifeLastFeedback('pane', null);
  const ruleMap = new Map(dl.rules.map(r => [r.rule, r]));
  const cands = daylifeStewardCandidates(a);

  const summaryBits = [];
  if (onRules) summaryBits.push(`правил: ${onRules}`);
  if (activeStewards) summaryBits.push(`управляющих: ${activeStewards}`);
  if (dl.current.length) summaryBits.push(`записей: ${dl.current.length}`);
  const summaryNote = summaryBits.length ? summaryBits.join(' · ') : 'все правила выключены';

  const ruleRowHtml = r => {
    const isNum = r.rule === 'aid' || r.rule === 'lodge';
    const draft = daylifeDraftMatches(args => args.rule === r.rule);
    const limitLabel = r.rule === 'aid' ? 'Лимит за сезон, мер' : 'Макс. в год, мер';
    const curVal = DAYLIFE_UI.drafts[r.rule] != null
      ? DAYLIFE_UI.drafts[r.rule]
      : (r.limit != null ? String(r.limit).replace('.', ',') : '');
    const draftBadge = draft
      ? `<span class="dl-pending">${draft.args?.off ? 'снимется на рассвете' : 'вступит на рассвете'} <button type="button" class="evlink" data-hero-cancel="${esc(draft.id)}">отменить</button></span>`
      : '';

    if (isNum) {
      return `<div class="dl-rule is-num${r.on ? ' is-on' : ''}">
        <div class="dl-rule-head">
          <span class="dl-rule-name">${esc(r.text)}</span>
          <span class="dl-state ${r.on ? 'on' : 'off'}">${r.on ? `до ${esc(daylifeFmtGenM(r.limit))}` : 'выкл.'}</span>
        </div>
        <div class="dl-num-ctrl">
          <label class="dl-num-lbl"><span>${esc(limitLabel)}</span>
            <input type="text" inputmode="decimal" class="dl-num-inp" data-dl-limit="${esc(r.rule)}" value="${esc(curVal)}" placeholder="0,1–100" aria-label="${esc(limitLabel)}">
          </label>
          <button type="button" class="dl-btn${r.on ? '' : ' is-main'}" data-dl-rule-set="${esc(r.rule)}">${r.on ? 'Изменить' : 'Включить'}</button>
          ${r.on ? `<button type="button" class="dl-btn is-ghost" data-dl-rule-off="${esc(r.rule)}">Снять</button>` : ''}
        </div>
        ${draftBadge}
      </div>`;
    }

    return `<div class="dl-rule${r.on ? ' is-on' : ''}">
      <div class="dl-rule-row">
        <span class="dl-rule-name">${esc(r.text)}</span>
        <button type="button" class="dl-toggle${r.on ? ' on' : ''}" data-dl-rule-toggle="${esc(r.rule)}" aria-pressed="${r.on}">${r.on ? 'Вкл.' : 'Выкл.'}</button>
      </div>
      ${draftBadge}
    </div>`;
  };

  const groupsHtml = DAYLIFE_RULE_GROUPS.map(grp => {
    const items = grp.rules.map(k => ruleMap.get(k)).filter(Boolean);
    if (!items.length) return '';
    return `<div class="dl-rgroup"><div class="dl-rhead">${esc(grp.title)}</div>${items.map(ruleRowHtml).join('')}</div>`;
  }).join('');

  const stewardsHtml = dl.stewards.map(st => {
    const draft = daylifeDraftMatches(args => args.duty === st.duty);
    const draftBadge = draft
      ? `<div class="dl-pending">${draft.args?.off ? 'отзыв на рассвете' : 'назначение на рассвете'} <button type="button" class="evlink" data-hero-cancel="${esc(draft.id)}">отменить</button></div>`
      : '';
    const capDuty = st.text ? st.text[0].toUpperCase() + st.text.slice(1) : st.duty;
    const desc = DAYLIFE_DUTY_DESC[st.duty] || '';

    if (st.id != null) {
      const sinceTxt = st.since != null && typeof SIM.date === 'function' ? `с ${SIM.date(st.since, S.climate)}` : '';
      return `<div class="dl-steward is-set">
        <div class="dl-st-top">
          <b>${esc(capDuty)}</b>
          <span class="dl-st-who">${typeof personBtn === 'function' ? personBtn(st.id) : esc(st.name)}${sinceTxt ? ` <small>${esc(sinceTxt)}</small>` : ''}</span>
          <button type="button" class="dl-btn is-ghost" data-dl-steward-off="${esc(st.duty)}">Отозвать</button>
        </div>
        <p class="dl-st-desc">${esc(desc)}</p>
        <p class="dl-st-warn">${esc(DAYLIFE_STEWARD_WARN)}</p>
        ${draftBadge}
      </div>`;
    }

    const pickVal = DAYLIFE_UI.drafts['pick_' + st.duty] || '';
    const freeCands = cands.filter(c => !c.busy);
    const opts = cands.map(c => `<option value="${c.m.id}"${String(c.m.id) === String(pickVal) ? ' selected' : ''}>${esc(c.m.name)}${c.busy ? (c.m.sex === 'f' ? ' (занята поручением)' : ' (занят поручением)') : ''}</option>`).join('');
    return `<div class="dl-steward">
      <div class="dl-st-top">
        <b>${esc(capDuty)}</b>
        <span class="dl-state off">свободно</span>
      </div>
      <p class="dl-st-desc">${esc(desc)}</p>
      <p class="dl-st-warn">${esc(DAYLIFE_STEWARD_WARN)}</p>
      ${cands.length
        ? `<div class="dl-st-ctrl">
            <select class="dl-sel" data-dl-pick="${esc(st.duty)}" aria-label="Кому поручить: ${esc(st.text)}">
              <option value="">Выберите жителя…</option>
              ${opts}
            </select>
            <button type="button" class="dl-btn is-main" data-dl-steward-set="${esc(st.duty)}">Назначить</button>
          </div>${!freeCands.length ? '<p class="note">Все взрослые в деревне сейчас заняты поручениями.</p>' : ''}`
        : '<p class="note">Нет свободных взрослых в вашей деревне.</p>'}
      ${draftBadge}
    </div>`;
  }).join('');

  const curHtml = dl.current.length
    ? `<ul class="dl-lines">${dl.current.slice().reverse().map(daylifeLineHtml).join('')}</ul>`
    : '<p class="note">В этом сезоне автоматических решений ещё не было.</p>';

  const lastSeasonBtn = dl.season
    ? `<button type="button" class="dl-btn" data-dl-open-season>${esc(dl.season.title)} (${dl.season.lines.length})</button>`
    : '';

  return `<details class="rel hero-daylife"${DAYLIFE_UI.open ? ' open' : ''}>
    <summary><b>Уклад и управляющие</b> <small class="note">${esc(summaryNote)}${pendingCnt ? ` · ждёт рассвета: ${pendingCnt}` : ''}</small></summary>
    <div class="dl-box">
      <p class="note">Уклад берёт на себя обычные бытовые просьбы. Сцены, браки, споры, болезни и власть всегда остаются за вами.</p>
      ${fb ? `<div class="dl-fb tone-${fb.tone}">${esc(fb.text)}${fb.draft ? ` <button type="button" class="evlink" data-hero-cancel="${esc(fb.id)}">отменить</button>` : ''}</div>` : ''}
      <div class="dl-sec">
        <h4 class="dl-kicker">Правила уклада</h4>
        ${groupsHtml}
      </div>
      <div class="dl-sec">
        <h4 class="dl-kicker">Управляющие делами</h4>
        ${stewardsHtml}
      </div>
      <details class="dl-journal"${DAYLIFE_UI.journalOpen ? ' open' : ''}>
        <summary><b>Журнал этого сезона</b> <small class="note">(${dl.current.length})</small></summary>
        ${curHtml}
      </details>
      ${lastSeasonBtn ? `<div class="fbtn dl-foot-acts">${lastSeasonBtn}</div>` : ''}
    </div>
  </details>`;
}

/* ----- 4. Person Card integration (checks SIM.daylifeBusy(S, a.id)) ----- */
function daylifePersonSectionHtml(a) {
  if (!S || !a || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroDaylife !== 'function') return '';
  const h = heroA();
  if (!h || h.id === a.id || a.dead) return '';
  const dl = daylifeView();
  if (!dl) return '';

  const myDuty = dl.stewards.find(st => st.id === a.id) || null;
  const busy = typeof SIM.daylifeBusy === 'function' ? !!SIM.daylifeBusy(S, a.id) : false;
  const fb = daylifeLastFeedback('person', a.id);
  const sameVillage = h.group != null && a.group === h.group && a.age >= 16 && !a.captive && !a.thrall;

  if (myDuty) {
    const capDuty = myDuty.text ? myDuty.text[0].toUpperCase() + myDuty.text.slice(1) : myDuty.duty;
    const draftOff = daylifeDraftMatches(args => args.duty === myDuty.duty && args.off);
    return `<div class="ci-sec dl-person">
      <h4 class="ci-kicker">Поручение от вас</h4>
      <p class="dl-p-line">Ведёт ваше дело: <b>${esc(capDuty)}</b>.</p>
      <p class="dl-st-warn">${esc(DAYLIFE_STEWARD_WARN)}</p>
      ${fb ? `<div class="dl-fb tone-${fb.tone}">${esc(fb.text)}</div>` : ''}
      <div class="dl-p-acts">
        <button type="button" class="dl-btn is-ghost" data-dl-p-off="${esc(myDuty.duty)}:${a.id}">Отозвать поручение</button>
        ${draftOff ? `<span class="dl-pending">отзыв на рассвете</span>` : ''}
      </div>
    </div>`;
  }

  if (busy) {
    return `<div class="ci-sec dl-person is-busy">
      <h4 class="ci-kicker">Поручение</h4>
      <p class="dl-p-line"><b>${a.sex === 'f' ? 'Занята' : 'Занят'} поручением.</b> Назначить на второе дело нельзя.</p>
      ${fb ? `<div class="dl-fb tone-${fb.tone}">${esc(fb.text)}</div>` : ''}
    </div>`;
  }

  if (!sameVillage) return '';

  const pickKey = `p_duty_${a.id}`;
  const defaultDuty = (dl.stewards.find(st => st.id == null) || dl.stewards[0])?.duty || 'yard';
  const selDuty = DAYLIFE_UI.drafts[pickKey] || defaultDuty;
  const opts = dl.stewards.map(st => {
    const cap = st.text ? st.text[0].toUpperCase() + st.text.slice(1) : st.duty;
    const note = st.id != null ? ` (занято: ${st.name})` : '';
    return `<option value="${esc(st.duty)}"${st.duty === selDuty ? ' selected' : ''}>${esc(cap + note)}</option>`;
  }).join('');
  const draftSet = daylifeDraftMatches(args => args.who === a.id && !args.off);

  return `<div class="ci-sec dl-person">
    <h4 class="ci-kicker">Поручить дело</h4>
    <p class="dl-st-warn">${esc(DAYLIFE_STEWARD_WARN)}</p>
    ${fb ? `<div class="dl-fb tone-${fb.tone}">${esc(fb.text)}</div>` : ''}
    <div class="dl-st-ctrl">
      <select class="dl-sel" data-dl-p-duty="${a.id}" aria-label="Дело для поручения">${opts}</select>
      <button type="button" class="dl-btn is-main" data-dl-p-set="${a.id}">Назначить</button>
    </div>
    ${draftSet ? `<div class="dl-pending">назначение на рассвете <button type="button" class="evlink" data-hero-cancel="${esc(draftSet.id)}">отменить</button></div>` : ''}
  </div>`;
}

/* ----- 5. Non-blocking collapsible Season Summary Card (shown once per hero per season.key) ----- */
function seasonReportHtml(season) {
  const fromStr = season.from != null && typeof SIM.date === 'function' ? SIM.date(season.from, S.climate) : '';
  const untilStr = season.until != null && typeof SIM.date === 'function' ? SIM.date(season.until, S.climate) : '';
  const period = fromStr && untilStr ? (fromStr === untilStr ? fromStr : `${fromStr} — ${untilStr}`) : (fromStr || untilStr);
  const grainTxt = daylifeFmtSignedM(season.grain);
  const grainCls = season.grain > 0.05 ? 'is-up' : season.grain < -0.05 ? 'is-down' : '';
  const logsTxt = daylifeFmtSignedLogs(season.logs);
  const logsCls = season.logs > 0.05 ? 'is-up' : season.logs < -0.05 ? 'is-down' : '';
  const givenTxt = season.given > 0.05 ? (typeof measW === 'function' ? measW(season.given) : `${String(season.given).replace('.', ',')} мер`) : '';

  const alertCnt = (season.lines || []).filter(l => l.error || l.taken > 0).length;
  const changes = season.changes || [];
  const lines = season.lines || [];
  // Extension hook for В5 (Chronicle voice at the bottom of the season summary card)
  const chronFooter = typeof chronicleSeasonFooterHtml === 'function' ? chronicleSeasonFooterHtml(season) : '';

  const body = DAYLIFE_UI.collapsed ? '' : `
    <div class="dl-rep-body">
      <div class="dl-rep-sec">
        <div class="dl-rep-kicker">Прирост запасов</div>
        <div class="dl-rep-stocks">
          <span class="dl-stock ${grainCls}"><b>Зерно:</b> ${esc(grainTxt)}</span>
          ${logsTxt ? `<span class="dl-stock ${logsCls}"><b>Брёвна:</b> ${esc(logsTxt)}</span>` : ''}
          ${givenTxt ? `<span class="dl-stock is-give"><b>Выдано помощи:</b> ${esc(givenTxt)}</span>` : ''}
        </div>
      </div>
      <div class="dl-rep-sec">
        <div class="dl-rep-kicker">Решения за сезон${lines.length ? ` · ${lines.length}` : ''}${alertCnt ? ` <em class="dl-tag is-err">внимание: ${alertCnt}</em>` : ''}</div>
        ${lines.length
          ? `<ul class="dl-lines">${lines.map(daylifeLineHtml).join('')}</ul>`
          : '<p class="note">По укладу и от управляющих решений не было.</p>'}
      </div>
      <div class="dl-rep-sec">
        <div class="dl-rep-kicker">Перемены отношений${changes.length ? ` · ${changes.length}` : ''}</div>
        ${changes.length
          ? `<ul class="dl-changes">${changes.map(c => {
            const tone = c.towardHero > 0 ? 'is-up' : c.towardHero < 0 ? 'is-down' : '';
            const nameHtml = c.id != null && S._a && S._a.has(c.id) && typeof personBtn === 'function'
              ? personBtn(c.id)
              : `<b>${esc(c.name || '')}</b>`;
            const bodyTxt = c.name && c.text && c.text.startsWith(c.name)
              ? `${nameHtml}${esc(c.text.slice(c.name.length))}`
              : esc(c.text || '');
            return `<li class="${tone}">${bodyTxt}</li>`;
          }).join('')}</ul>`
          : '<p class="note">Заметных перемен в отношениях за сезон не было.</p>'}
      </div>
      ${chronFooter}
    </div>`;

  return `<div class="dl-rep-head">
      <div class="dl-rep-title">
        <em>${esc(season.title || 'Итог сезона')}</em>
        ${period ? `<small>${esc(period)}</small>` : ''}
      </div>
      <div class="dl-rep-btns">
        <button type="button" class="dl-rep-btn" data-dl-rep-toggle title="${DAYLIFE_UI.collapsed ? 'Развернуть' : 'Свернуть'}">${DAYLIFE_UI.collapsed ? 'Развернуть' : 'Свернуть'}</button>
        <button type="button" class="dl-rep-x" data-dl-rep-close aria-label="Закрыть итог сезона" title="Закрыть">×</button>
      </div>
    </div>
    ${DAYLIFE_UI.collapsed ? `<div class="dl-rep-mini">Зерно: <b>${esc(grainTxt)}</b> · решений: ${lines.length}${alertCnt ? ` · <span class="dl-mini-err">просчёты/взято: ${alertCnt}</span>` : ''}</div>` : body}`;
}

function daylifeTick() {
  let box = DAYLIFE_UI.reportBox || $('campSeasonReport');
  if (!S || typeof heroOn !== 'function' || !heroOn()) {
    if (box) box.hidden = true;
    return;
  }
  const dl = daylifeView();
  const season = dl && dl.season;
  if (!season || season.key == null) {
    if (box) box.hidden = true;
    return;
  }
  const h = heroA();
  const tag = `${h ? h.id : 0}:${season.key}`;
  // Auto-show once per hero when season.key arrives (without pausing time, never replacing scenes)
  if (DAYLIFE_UI.seenSeasonKey !== tag) {
    DAYLIFE_UI.seenSeasonKey = tag;
    DAYLIFE_UI.collapsed = document.body.classList.contains('now-on'); // one line; «Развернуть» shows the rest
  }
  const shouldShow = (DAYLIFE_UI.dismissedKey !== tag) || (DAYLIFE_UI.forceShowKey === tag);
  // Scenes & #focus modal always take priority
  const focusOpen = $('focus') && !$('focus').hidden;
  const titleOpen = document.body.classList.contains('title-screen');
  if (!shouldShow || focusOpen || titleOpen) {
    if (box) box.hidden = true;
    return;
  }
  if (!box) {
    box = document.createElement('section');
    box.id = 'campSeasonReport';
    box.className = 'camp-season-report';
    box.setAttribute('aria-label', 'Итог сезона');
    document.body.appendChild(box);
    DAYLIFE_UI.reportBox = box;
  }
  const domKey = `${tag}|${DAYLIFE_UI.collapsed ? 1 : 0}|${(season.lines || []).length}|${(season.changes || []).length}|${season.grain}|${season.given}`;
  box.hidden = false;
  box.classList.toggle('is-collapsed', !!DAYLIFE_UI.collapsed);
  if (DAYLIFE_UI.reportDomKey !== domKey) {
    DAYLIFE_UI.reportDomKey = domKey;
    box.innerHTML = seasonReportHtml(season);
  }
}

/* ----- 6. Queueing daylife intents through day-boundary queue ----- */
async function daylifeQueue(args, label, meta) {
  if (!S || typeof heroOn !== 'function' || !heroOn()) return false;
  const id = `h${S.tick}-${++HERO_UI.cmd}-${(S.evId || 0) % 997}`;
  const view = await mainRunner.queueIntent({ id, day: S.tick, revision: 1, kind: 'daylife', args });
  DAYLIFE_UI.last = {
    id,
    scope: meta?.scope || 'pane',
    who: meta?.who ?? args.who ?? null,
    rule: args.rule || null,
    duty: args.duty || null,
    label,
    t: S.tick
  };
  DAYLIFE_UI.rev++;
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
  if (typeof sel !== 'undefined' && sel != null && typeof card === 'function') card();
  if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
  return !!view;
}

/* ----- 7. Event listeners (toggles, limit inputs, stewards, season report) ----- */
document.addEventListener('toggle', e => {
  const el = e.target;
  if (!el || !el.classList) return;
  if (el.classList.contains('hero-daylife')) DAYLIFE_UI.open = el.open;
  if (el.classList.contains('dl-journal')) DAYLIFE_UI.journalOpen = el.open;
}, true);

document.addEventListener('input', e => {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.dlLimit) DAYLIFE_UI.drafts[t.dataset.dlLimit] = t.value;
});

document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.dlPick) DAYLIFE_UI.drafts['pick_' + t.dataset.dlPick] = t.value;
  if (t.dataset.dlPDuty) DAYLIFE_UI.drafts['p_duty_' + t.dataset.dlPDuty] = t.value;
});

document.addEventListener('click', async e => {
  const t = e.target && e.target.closest && e.target.closest(
    '[data-dl-rule-toggle],[data-dl-rule-set],[data-dl-rule-off],[data-dl-steward-set],[data-dl-steward-off],[data-dl-p-set],[data-dl-p-off],[data-dl-open-season],[data-dl-rep-toggle],[data-dl-rep-close]'
  );
  if (!t || !S || typeof heroOn !== 'function' || !heroOn()) return;
  const a = heroA();
  if (!a) return;

  // Season summary card collapse / close / reopen
  if (t.dataset.dlRepToggle !== undefined) {
    DAYLIFE_UI.collapsed = !DAYLIFE_UI.collapsed;
    DAYLIFE_UI.reportDomKey = '';
    daylifeTick();
    return;
  }
  if (t.dataset.dlRepClose !== undefined) {
    const dl = daylifeView();
    if (dl && dl.season) {
      const tag = `${a.id}:${dl.season.key}`;
      DAYLIFE_UI.dismissedKey = tag;
      if (DAYLIFE_UI.forceShowKey === tag) DAYLIFE_UI.forceShowKey = null;
    }
    if (DAYLIFE_UI.reportBox) DAYLIFE_UI.reportBox.hidden = true;
    return;
  }
  if (t.dataset.dlOpenSeason !== undefined) {
    const dl = daylifeView();
    if (dl && dl.season) {
      DAYLIFE_UI.forceShowKey = `${a.id}:${dl.season.key}`;
      DAYLIFE_UI.collapsed = false;
      DAYLIFE_UI.reportDomKey = '';
      daylifeTick();
    }
    return;
  }

  const dl = daylifeView();
  if (!dl) return;

  // Boolean rule toggle
  if (t.dataset.dlRuleToggle) {
    const rule = t.dataset.dlRuleToggle;
    const r = dl.rules.find(x => x.rule === rule);
    if (!r) return;
    if (r.on) await daylifeQueue({ by: a.id, rule, off: true }, `Снять правило: ${r.text}`, { scope: 'pane' });
    else await daylifeQueue({ by: a.id, rule }, `Включить правило: ${r.text}`, { scope: 'pane' });
    return;
  }

  // Numeric rule set / update limit (aid, lodge)
  if (t.dataset.dlRuleSet) {
    const rule = t.dataset.dlRuleSet;
    const r = dl.rules.find(x => x.rule === rule);
    const inp = document.querySelector(`[data-dl-limit="${rule}"]`);
    const raw = (inp ? inp.value : (DAYLIFE_UI.drafts[rule] ?? '')).trim().replace(',', '.');
    const num = raw === '' ? 0 : Number(raw);
    const limit = Number.isFinite(num) ? num : 0;
    DAYLIFE_UI.drafts[rule] = raw.replace('.', ',');
    await daylifeQueue({ by: a.id, rule, limit }, `${r ? r.text : rule} (до ${daylifeFmtGenM(limit)})`, { scope: 'pane' });
    return;
  }

  if (t.dataset.dlRuleOff) {
    const rule = t.dataset.dlRuleOff;
    const r = dl.rules.find(x => x.rule === rule);
    await daylifeQueue({ by: a.id, rule, off: true }, `Снять правило: ${r ? r.text : rule}`, { scope: 'pane' });
    return;
  }

  // Steward assign / revoke from Hero pane
  if (t.dataset.dlStewardSet) {
    const duty = t.dataset.dlStewardSet;
    const selEl = document.querySelector(`[data-dl-pick="${duty}"]`);
    const who = Number(selEl ? selEl.value : DAYLIFE_UI.drafts['pick_' + duty]);
    const st = dl.stewards.find(x => x.duty === duty);
    const target = Number.isFinite(who) && S._a ? S._a.get(who) : null;
    if (!target) {
      DAYLIFE_UI.last = null;
      HERO_UI.msg = 'Сначала выберите жителя из списка.';
      HERO_UI.msgT = S.tick;
      if (typeof heroRender === 'function') heroRender(true);
      return;
    }
    await daylifeQueue({ by: a.id, duty, who: target.id }, `Поручить «${st ? st.text : duty}»: ${target.name}`, { scope: 'pane', who: target.id });
    return;
  }

  if (t.dataset.dlStewardOff) {
    const duty = t.dataset.dlStewardOff;
    const st = dl.stewards.find(x => x.duty === duty);
    await daylifeQueue({ by: a.id, duty, off: true }, `Отозвать поручение «${st ? st.text : duty}»`, { scope: 'pane' });
    return;
  }

  // Steward assign / revoke directly from Person card
  if (t.dataset.dlPSet) {
    const whoId = Number(t.dataset.dlPSet);
    const selEl = document.querySelector(`[data-dl-p-duty="${whoId}"]`);
    const duty = (selEl && selEl.value) || DAYLIFE_UI.drafts[`p_duty_${whoId}`] || 'yard';
    const st = dl.stewards.find(x => x.duty === duty);
    const target = S._a && S._a.get(whoId);
    await daylifeQueue({ by: a.id, duty, who: whoId }, `Поручить «${st ? st.text : duty}»: ${target ? target.name : '#' + whoId}`, { scope: 'person', who: whoId });
    return;
  }

  if (t.dataset.dlPOff) {
    const [duty, whoStr] = t.dataset.dlPOff.split(':');
    const whoId = Number(whoStr);
    const st = dl.stewards.find(x => x.duty === duty);
    await daylifeQueue({ by: a.id, duty, off: true }, `Отозвать поручение «${st ? st.text : duty}»`, { scope: 'person', who: whoId });
  }
});
