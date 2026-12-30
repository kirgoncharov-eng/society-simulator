/* ---------- КМ1.4: campaign — the world through one person's eyes ---------- */
// The campaign is on while S.hero is alive. Then the feed, the «Тлеющие угли» and the director's stops read what the hero
// knows (SIM.heroKnowledge, SIM.knowsEv), never the whole S. His orders go through the day-boundary queue
// (mainRunner.queueIntent): the engine applies them by the same rules as for anybody. The observer mode is untouched.
const HERO_UI = { cmd: 0, form: null, deathSeen: null, introSeen: null, pick: null, msg: '', subtab: 'yard' };
const heroOn = () => !!(S && S.hero && !S.hero.dead && S._a.has(S.hero.id));
const heroA = () => (S && S.hero ? S._a.get(S.hero.id) : null);
const sexW = (a, m, f) => (a && a.sex === 'f' ? f : m);
const yearsW = n => { n = Math.floor(n); const d = n % 10, h = n % 100; return `${n} ${d === 1 && h !== 11 ? 'год' : d > 1 && d < 5 && (h < 12 || h > 14) ? 'года' : 'лет'}`; };
// «3,8 меры», «1 мера», «5 мер»: a comma, as the engine writes it, and the case by the number (КМ8: Astra saw «6,4» beside «6,5»)
const measW = v => { const r = Math.round(v * 10) / 10, n = Math.abs(r); return `${String(r).replace('.', ',')} ${n !== Math.round(n) ? 'меры' : n % 10 === 1 && n % 100 !== 11 ? 'мера' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'меры' : 'мер'}`; };
// ИВ0 «Правда экрана»: the hero's roof in the same words on every screen (HUD, hero sheet, council), from SIM.heroRoof
const aloneV = () => (typeof SIM.aloneView === 'function' && S ? SIM.aloneView(S) : null); // a life without a village (58-alone)
function heroRoofWords() {
  const r = typeof SIM.heroRoof === 'function' ? SIM.heroRoof(S) : null;
  if (!r || r.live === 'road') {
    const a = S.hero && S._a.get(S.hero.id);
    if (a && !a.group) return a.guide ? { text: 'У стана', low: 'у стана', warn: false, tip: 'Стан проводника у дороги: своего дома в деревне нет', r } : aloneV() && aloneV().roof ? { text: aloneV().roof, low: aloneV().roof[0].toLowerCase() + aloneV().roof.slice(1), warn: false, tip: 'Есть где спать и зимовать. Своего поля нет: кормят лес, вода и случайная работа', r } : { text: 'Без крова', low: 'без крова', warn: true, tip: 'Вы живёте без деревни, и зимовать негде. Поставьте шалаш или попроситесь к людям', r };
    return { text: 'В пути', low: 'в пути', warn: false, tip: 'Община ищет место для деревни', r };
  }
  const ho = r.host && S._a.get(r.host.id), hg = ho ? SIM.nameCase(ho, 'genitive') : '';
  const W = {
    own: ['Свой дом', 'свой дом', false, 'Своя изба защищает зимой'],
    parents: ['В доме родителей', 'в доме родителей', false, 'Живёте у родителей. Своя изба — своим лесом'],
    kin: ['У родни', 'у родни', false, hg ? `Живёте в избе ${hg}, пока нет своей` : 'Живёте у родни, пока нет своей избы'],
    lodge: ['На постое', hg ? `на постое у ${hg}` : 'на постое', false, hg ? `Живёте в избе ${hg} по уговору` : 'Живёте в чужой избе по уговору'],
    shelter: ['Шалаш', 'шалаш', true, 'В шалаше зимой легко заболеть'],
    none: ['Без крыши', 'без крыши', true, 'Нет крова — нужен постой или своя изба']
  }[r.live] || ['Без крыши', 'без крыши', true, ''];
  return { text: W[0], low: W[1], warn: W[2], tip: W[3], r };
}
// the hero's own house on its way: timber → enough timber → the frame → raised (null when he has his own house or none is begun)
function heroBuildLine(b) {
  if (!b) return '';
  const n = v => String(Math.round(v * 10) / 10).replace('.', ',');
  if (b.stage === 'ready') return 'Ваша изба готова · переезд к началу месяца';
  if (b.stage === 'frame') return `Сруб вашей избы · ${b.pct}\u00A0%`;
  if (b.stage === 'enough') return `Леса хватает (${n(b.need)} возов) · ${b.next ? 'ваша изба — следующая' : 'изба ждёт очереди'}. Можно сменить дело`;
  return `Своя изба: ${n(b.logs)} из ${n(b.need)} возов брёвен`;
}

/* ----- what the hero may see ----- */
// the chronicle in the campaign: only events he knows (an event the world has dropped stays in his own memory)
function heroSeen(ordered) {
  if (!heroOn() && !(S.hero && S.hero.dead && S.hero.keepView)) return ordered;
  const out = ordered.filter(e => SIM.knowsEv(S, e.id));
  const have = new Set(out.map(e => e.id));
  if (typeof SIM.heroScenes === 'function' && typeof SIM.eventById === 'function') {
    const hs = SIM.heroScenes(S);
    for (const sc of (hs && hs.done) || []) {
      if (!sc.ev || have.has(sc.ev) || !SIM.knowsEv(S, sc.ev)) continue;
      const ev = SIM.eventById(S, sc.ev);
      if (ev) { out.push(ev); have.add(ev.id); }
    }
  }
  for (const [id, m] of Object.entries(S.hero.mem || {})) if (!have.has(+id)) out.push({ id: +id, t: m.t, type: m.type, text: m.text, why: m.why, mem: true });
  return out.sort((a, b) => SIM.eventTime(b) - SIM.eventTime(a) || b.id - a.id);
}
function heroEvent(id, event) {
  if (!heroOn()) return event;
  if (event && SIM.knowsEv(S, id)) return event;
  const m = S.hero.mem && S.hero.mem[id];
  return m ? Object.assign({ id, mem: true }, m) : null; // ИВ1: a family page keeps its people and place
}
// the director watches the hero himself (what concerns him he sees with his own eyes)
function heroWatch(time, ignored) {
  if (!heroOn()) return undefined;
  return null; // СХ.1: in the campaign the clock keeps one even pace; the director no longer drops it to the hero
}
// «Тлеющие угли» in the campaign: what is smouldering where he lives, and the open troubles news carries; never a plot
// he has not been told of (two worlds that differ only by a hidden secret show the same embers)
const EMBER_PUBLIC = new Set(['water', 'plague', 'famine']);
const EMBER_NEWS = 420; // as far as talk of thirst, plague or a hungry winter carries
function heroEmberFilter(list) {
  if (!heroOn()) return list;
  const a = heroA(), g = a.group && S._g.get(a.group), at = g && g.home ? g.home : a;
  const out = [];
  for (const e of list) {
    const own = g && (e.gs || []).includes(g.id);
    if (e.kind === 'coup') {
      if (!own) continue;
      // who plots is not his to know: only how many grumble, which anyone in the village hears
      const mem = g.members.map(id => S._a.get(id)).filter(Boolean), angry = mem.filter(m => m.id !== g.leader && (m.res || 0) > 0.55).length;
      if (angry / Math.max(1, mem.length - 1) < 0.2) continue;
      out.push({ ...e, title: `В «${g.name}» копится обида на вождя`, why: `недовольных в деревне: ${angry} из ${mem.length}`, who: [g.leader], aId: g.leader });
      continue;
    }
    if (e.kind === 'feud') { if (own || (e.who || []).includes(a.id)) out.push(e); continue; }
    if (own) { out.push(e); continue; }
    if (EMBER_PUBLIC.has(e.kind) && e.x != null && Math.hypot(e.x - at.x, e.y - at.y) < EMBER_NEWS) out.push(e);
  }
  return out;
}

/* ----- orders: through the queue at the day boundary ----- */
async function heroOrder(kind, payload, label) {
  if (!heroOn()) return;
  if (kind === 'favor' && !payload.need) { const f = ((SIM.heroFavors(S) || {}).list || []).find(x => x.id === payload.to); if (f && f.need) payload = { ...payload, need: f.need.k }; } // the very help he was shown: overnight another trouble may come to that house
  const id = `h${S.tick}-${++HERO_UI.cmd}-${(S.evId || 0) % 997}`;
  const cmd = kind === 'mill' ? { id, day: S.tick, revision: 1, kind, offer: payload } : { id, day: S.tick, revision: 1, kind, args: payload };
  const view = await mainRunner.queueIntent(cmd);
  HERO_UI.msg = view ? `Записано: ${label}. Решится на рассвете.` : 'Это сейчас не сделать.'; HERO_UI.msgT = S.tick;
  if (view) { (S.heroOrders || (S.heroOrders = [])).push([id, label]); if (S.heroOrders.length > 40) S.heroOrders.shift(); }
  HERO_UI.form = null;
  heroRender(true);
  return !!view;
}
async function heroCancel(id) {
  const d = (S.dayIntents || []).find(x => x.id === id);
  if (!d) return;
  await mainRunner.cancelIntent({ id, day: d.day, revision: d.revision + 1 });
  HERO_UI.msg = 'Отменено.';
  heroRender(true);
}
function orderResult(id) {
  const r = S.intentResults && S.intentResults[id];
  if (!r) return (S.dayIntents || []).some(d => d.id === id && d.status === 'draft') ? 'ждёт рассвета' : null;
  if (!r.result) return 'отменено';
  const x = r.result;
  if (!x.ok) return `не вышло: ${x.why}`;
  if (Array.isArray(x.found)) return x.found.length ? `сходили (${String(x.km).replace('.', ',')} км): ${x.found.join(', ')}` : `сходили (${String(x.km).replace('.', ',')} км): ничего нового`; // КМ11.3
  if (x.past) return `${orderOutcome(x)}. Встретили словами: «${x.past}»`; // КМ11.2
  return orderOutcome(x);
}
function orderOutcome(x) {
  if (Number.isFinite(x.warm)) return x.warm ? `пир состоялся, к вам теплее относятся: ${x.warm}. Это ещё не голоса на сходе` : 'пир состоялся, но заметной поддержки не прибавил';
  if (x.wed) return 'согласие, свадьба';
  if (x.wed === false || x.agreed === false || x.moved === false) return `отказ${x.why ? `: ${x.why}` : ''}`;
  if (x.agreed) return 'согласие';
  if (x.moved) return 'приняли';
  return 'сказано';
}

/* ----- the reasons a head gives, in words ----- */
function whyWords(kind, keys, g) {
  const W = kind === 'mill' ? SIM.DEAL_WHY : SIM.RYAD_WHY;
  return (keys || []).map(([k, x]) => { try { return W && W[k] ? W[k](g || { name: '?' }, x) : k; } catch (e) { return k; } });
}
// «what will the head say»: shown only when the hero knows him and how he stands to the hero (his own community)
function judgeHint(d) {
  const a = heroA(); if (!a) return '';
  const gid = d.kind === 'mill' ? d.to : a.group, g = S._g.get(gid);
  if (!g || g.id !== a.group) return '<p class="note">Как ответят чужие, заранее не знаешь.</p>';
  const j = SIM.judgeDeal(S, d);
  if (!j || j.gone) return '';
  const ok = j.ok, reasons = [...whyWords(d.kind, j.hard, g), ...whyWords(d.kind, j.soft, g)], plus = whyWords(d.kind, j.plus, g);
  return `<div class="hero-judge ${ok ? 'ok' : 'no'}"><b>${ok ? 'Скорее согласятся' : 'Скорее откажут'}.</b> ${esc((ok ? plus : reasons).slice(0, 3).join('; '))}${!ok && j.counter ? `. Согласились бы на ${esc(measW(j.counter))} в год` : ''}</div>`;
}

/* ----- the hero's world in words ----- */
function heroKids(a) {
  const grown = S.agents.filter(o => o.mother === a.id || o.father === a.id);
  const small = (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id);
  return { grown, small };
}
function heroNeeds(a, g) {
  const out = [];
  if (!g && !a.guide) out.push(aloneV() ? ['Без деревни', aloneV().n ? `Рядом ${aloneV().names.join(', ')}. ${aloneV().n >= aloneV().need ? 'Этого хватит на свою деревню.' : `Для своей деревни нужно ещё ${aloneV().need - aloneV().n === 1 ? 'одного' : 'двоих'}.`}` : 'Найдёте троих — сможете поставить свою деревню. Или попроситесь к чужим.'] : ['Своих нет', `${sexW(a, 'Он', 'Она')} без общины: ни поля, ни крова, ни защиты. Пристать к деревне — первое дело.`]);
  if (g && g.home && !a.shel && !a.shelter) out.push(['Нет крыши', 'Ночевать негде. Можно проситься на постой к хозяину дома своей общины.']);
  if (g && g.home && g.thirst) out.push(['Вода', `«${g.name}» мучается жаждой.`]);
  if (g && g.home && g.treasury < g.members.length * 2) out.push(['Хлеб', 'В общем амбаре мало хлеба до новой жатвы.']);
  if (!a.spouse && a.age >= 18) out.push(['Семья', `${sexW(a, 'Жены', 'Мужа')} нет. Без детей род кончится на ${sexW(a, 'нём', 'ней')}.`]);
  const k = heroKids(a);
  if (a.spouse && !k.grown.length && !k.small.length && a.age >= 18) out.push(['Дети', 'Детей пока нет.']);
  if (a.debt) out.push(['Долг', `Должен ${Math.round(a.debt)}${a.bond ? ', в кабале' : ''}.`]);
  if (a.feud && !a.feud.done) out.push(['Месть', `Ждёт мести за ${a.feud.rel} ${a.feud.v}.`]);
  return out;
}
function heroHead(a, g) {
  const role = !g ? 'одиночка' : a.role === 'leader' ? `глава «${g.name}»` : `${g.home ? sexW(a, 'общинник', 'общинница') : 'в ватаге'} «${g.name}»`;
  const job = g && g.home ? (JOB[a.job] || 'без дела') : g ? 'кочует' : '';
  const sp = a.spouse && S._a.get(a.spouse);
  const k = heroKids(a);
  const fam = [sp ? `${sexW(a, 'жена', 'муж')} ${personBtn(sp.id)}` : sexW(a, 'не женат', 'не замужем'),
    k.grown.length ? `взрослые дети: ${k.grown.map(c => personBtn(c.id)).join(', ')}` : '',
    k.small.length ? `малых детей ${k.small.length}` : ''].filter(Boolean).join(' · ');
  if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.portraitSvg && !document.body.classList.contains('full-ui')) {
    const rw = heroRoofWords(), roofTxt = rw.text;
    const roofWarn = rw.warn;
    const grainWarn = (a.wealth || 0) < 3;
    return `<div class="hs-hero-head">
      <div class="hs-hero-top">
        <div class="hs-port">${CAMP_HUD.portraitSvg(a, { tag: 'sheet' })}</div>
        <div class="hs-id">
          <h3 class="hero-name">${esc(a.name)}</h3>
          <p class="role">${esc(role)} · ${esc(yearsW(a.age))}${job ? ` · ${esc(job)}` : ''}</p>
        </div>
      </div>
      <div class="hs-vitals">
        <span class="hs-pill${grainWarn ? ' is-warn' : ''}"><b>Запас:</b> ${esc(measW(a.wealth))}</span>
        <span class="hs-pill${roofWarn ? ' is-warn' : ''}"><b>Кров:</b> ${esc(roofTxt)}</span>
      </div>
      ${typeof heroStanding === 'function' ? heroStanding(a) : ''}
      <p class="hs-fam">${fam}</p>
    </div>`;
  }
  return `<h3 class="hero-name">${esc(a.name)}</h3>
    <p class="role">${esc(role)} · ${esc(yearsW(a.age))}${job ? ` · ${esc(job)}` : ''} · запас ${esc(measW(a.wealth))}</p>
    ${typeof heroStanding === 'function' ? heroStanding(a) : ''}
    <p class="rel">${fam}</p>`;
}
function heroRights(a) {
  const rs = SIM.rightsOf(S, a.id);
  if (!rs.length) return '';
  return `<div class="rel"><b>Права</b><ul>${rs.map(r => `<li>${esc(r.word)}${r.ofName ? ` в «${esc(r.ofName)}»` : ''}${r.broken ? ' — <b>нарушено</b>' : ''}${r.basisText ? ` <small>основание: ${esc(r.basisText)}</small>` : ''}${evLink(r.basis)}</li>`).join('')}</ul></div>`;
}
const DEAL_STATE = { offer: 'ждёт ответа', open: 'в силе', paying: 'платят', refused: 'отказали', done: 'исполнен', void: 'не состоялся', broken: 'нарушен', kept: 'исполнен' };
function heroDeals(a) {
  const ds = SIM.dealsOf(S, a.id, true).slice(0, 8);
  if (!ds.length) return '';
  return `<div class="rel"><b>Мои уговоры</b><ul class="hero-deals">${ds.map(d => {
    const v = d.kind === 'mill' ? `вклад в мельницу «${esc(d.gName || (S._g.get(d.to) || {}).name || '?')}»` : `${esc(d.word || d.kind)}: ${esc(d.what || '')}`;
    const acts = d.kind !== 'mill' && d.state === 'open' && !d.breach ? `<span class="hero-acts"><button type="button" data-hero-breach="${d.id}">Нарушить</button><select data-hero-grieve="${d.id}" aria-label="Если нарушат">${[['', 'если нарушат — как все'], ['sue', 'если нарушат — в суд'], ['feud', 'если нарушат — сам'], ['bear', 'если нарушат — стерпеть']].map(([k, l]) => `<option value="${k}"${(d.griefHow || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span>` : '';
    const why = d.state === 'refused' && d.reasons && d.reasons.length ? ` <small>${esc(d.reasons.slice(0, 2).join('; '))}</small>` : '';
    return `<li>${v} — <i>${esc(DEAL_STATE[d.state] || d.state)}</i>${d.breach ? ` <b>нарушил ${esc(d.breach.byName || '')}</b>` : ''}${why}${evLink(d.ev)}${acts}</li>`;
  }).join('')}</ul></div>`;
}
// ИВ6: the rules the hero keeps without being asked — the thresholds of a habit, a broken word — sit deeper, under «Настройки»
function heroSettingsHtml(a) {
  const habit = typeof habitSettingsHtml === 'function' ? habitSettingsHtml(a) : '';
  return `<details class="rel hero-settings"${HERO_UI.settings ? ' open' : ''}><summary><b>Настройки</b> <small class="note">привычки и правила</small></summary>
    ${habit ? `<div class="hs-block"><b>Привычное дело</b>${habit}</div>` : '<p class="note">Привычного дела нет: в вопросе о сезоне можно отметить «Держаться этого дела».</p>'}
    <div class="hs-block">${heroWrongHtml()}</div></details>`;
}
document.addEventListener('toggle', e => { if (e.target && e.target.classList && e.target.classList.contains('hero-settings')) HERO_UI.settings = e.target.open; }, true);
// «Слово героя» К1 (58-word): say the village anything; what it made of it. The draft outlives a redraw of the panel.
document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'heroWordText') HERO_UI.wordDraft = ev.target.value; });
// шаг 4 к «можно играть»: what the store could buy now, each with its price (SIM.spendView, 58-spend)
function heroSpendHtml(a) {
  const V = typeof SIM.spendView === 'function' ? SIM.spendView(S) : null;
  if (!V || (!V.acts.length && !V.why.length)) return '';
  const rows = V.acts.map(x => `<li><button type="button" class="evlink" data-hero-cmd="${x.cmd}${x.to != null ? `:${x.to}` : x.cmd === 'dole' ? `:${x.v}` : ''}">${esc(x.label)}</button><br><small>${esc(x.sub)}</small></li>`);
  return `<div class="rel hero-spend"><b>Ваш запас: ${esc(measW(V.wealth))}</b> <small>(${esc(measW(V.keep))} оставите себе)</small>${rows.length ? `<ul>${rows.join('')}</ul>` : ''}${V.why.length ? `<p class="note">${esc(V.why[0])}.</p>` : ''}</div>`;
}
function heroWordHtml(a) {
  const v = SIM.wordView(S), no = SIM.wordWhyNot(S);
  const say = no ? `<p class="note">${esc(no)}</p>` : `<p class="note">${v && v.holders ? `Можно сказать новое слово, но оно заменит прежнее: его держатся ${v.holders}, и они его оставят.` : 'Скажите деревне что угодно, хоть чушь. Люди сами решат, что это значит.'}</p>
    <p><input id="heroWordText" type="text" maxlength="120" placeholder="например: рыба в пятницу священна" style="width:100%" value="${esc(HERO_UI.wordDraft || '')}"> <button type="button" data-hero-word>${v && v.holders ? 'Сказать новое слово' : 'Сказать деревне'}</button></p>`;
  if (!v) return `<div class="rel"><b>Ваше слово</b>${say}</div>`;
  const vil = v.villages.map(x => `«${esc(x.name)}» — ${x.n}`).join(', ');
  return `<div class="rel"><b>Ваше слово живёт</b> <small class="note">«${esc(v.text)}», сказано ${esc(SIM.date(v.t, S.climate))} в «${esc(v.gName)}»</small>
    <p>${v.holders ? `Держатся слова ${v.holders}: ${vil}.` : 'Слово забыли: его больше никто не держится.'}${v.hooks.length ? '' : ' Зацепиться в нём не за что, и его скоро забудут.'}</p>
    ${v.readings.length ? `<ul>${v.readings.map(r => `<li>так его толкуют ${r.n}: ${esc(r.text)}</li>`).join('')}</ul>` : ''}
    ${v.rite ? `<p><b>День слова</b> — раз в месяц, через ${v.rite.next} дн.: те, кто держит слово как правило, ${esc(v.rite.what)}. Они не работают этот день${v.rite.share ? ` и отдают по ${String(v.rite.share).replace('.', ',')} меры своей еды, если у них есть больше ${v.rite.keep} мер` : ''}. Справляют, где таких не меньше ${v.rite.min}.</p>
      ${v.rite.rites ? `<p class="note">Цена слова за всё время: ${v.rite.days} человеко-дней работы${v.rite.food ? `, ${String(v.rite.food).replace('.', ',')} мер еды` : ''}. ${v.rite.at.map(x => `«${esc(x.name)}» — ${x.n} раз${x.ev ? ` <button type="button" class="evlink" data-ev="${x.ev}">↗</button>` : ''}`).join(', ')}.</p>` : '<p class="note">Пока его не справляли: правилом слово держат слишком мало людей.</p>'}` : ''}
    ${v.proofs.length ? `<p class="note">Беды, которые связали со словом:</p><ul>${v.proofs.map(p => `<li><button type="button" class="evlink" data-ev="${p.ev}">${esc(p.text)}</button></li>`).join('')}</ul>` : ''}
    ${say}</div>`;
}
function heroOrdersHtml() {
  const list = (S.heroOrders || []).slice(-6).reverse().map(([id, label]) => [id, label, orderResult(id)]).filter(x => x[2]);
  if (!list.length) return '';
  return `<div class="rel"><b>Мои распоряжения</b><ul>${list.map(([id, label, r]) => `<li>${esc(label)} — <i>${esc(r)}</i>${r === 'ждёт рассвета' ? ` <button type="button" data-hero-cancel="${esc(id)}">Отменить</button>` : ''}</li>`).join('')}</ul></div>`;
}
function heroKnows() {
  const k = SIM.heroKnowledge(S, 6);
  if (!k.length) return '<p class="note">Пока ничего не узнал.</p>';
  return `<ol class="hero-know">${k.map(e => `<li><button type="button" class="evlink" data-ev="${e.id}">${esc(e.text)}</button> <small>${esc(SIM.date(e.t, S.climate))} · ${esc(e.howWord)}</small></li>`).join('')}</ol>`;
}

/* ----- КМ4: the family — courting, a guardian, feeding the children, a move ----- */
const placeOf = gid => { const o = gid && S._g.get(gid); return o ? ` «${esc(o.name)}»` : ''; };
function wardOf(a) {
  const r = (S.rights || []).find(x => x.what === 'ward' && x.of === a.id && x.end === undefined);
  return r && S._a.get(r.who);
}
function heroFamily(a, g) {
  const k = heroKids(a), lines = [], acts = [];
  const form = HERO_UI.form && HERO_UI.form.type;
  if (!a.spouse && a.age >= 18) {
    if (form === 'court') {
      const ch = SIM.courtChoices(S, a.id, 6);
      lines.push(ch.length ? `<p class="rel"><b>К кому свататься${a.sex === 'f' ? ' (позвать жениха)' : ''}:</b></p><ul>${ch.map(c => `<li><button type="button" class="evlink" data-hero-cmd="court:${c.id}">${esc(c.name)}, ${esc(yearsW(c.age))}${placeOf(c.group)}</button> — <i>${c.likely ? 'скорее согласится' : 'скорее откажет'}</i>${c.why.length ? ` <small>${esc(c.why.slice(0, 2).join('; '))}</small>` : ''}</li>`).join('')}</ul>` : '<p class="note">Свободных по годам и поблизости нет. Можно перебраться туда, где они есть.</p>');
      acts.push(`<button type="button" data-hero-form="">Не сейчас</button>`);
    } else { // ИВ6: courting is a deed with a person: it is on his or her card; the sheet only names who is near
      const ch = SIM.courtChoices(S, a.id, 3);
      if (ch.length) lines.push(`<p class="note hero-onpeople">${a.sex === 'f' ? 'Позвать в мужья' : 'Посвататься'} — в карточке человека: ${ch.map(c => personBtn(c.id)).join(', ')}.</p>`);
    }
  }
  // ИВ7: while the parent lives, the family sees who would take the small ones in and what would go to whom — by the
  // rules the world will use (SIM.lineAhead)
  const LA = (k.small.length || k.grown.length) && typeof SIM.lineAhead === 'function' ? SIM.lineAhead(S) : null;
  if (LA && (LA.raise.length || LA.gets.length)) {
    const rows = LA.raise.map(x => `<li><b>${x.name ? esc(x.name) : x.sex === 'f' ? 'Дочь' : 'Сын'}, ${(S.tick - x.t) < 360 ? 'младенец' : esc(yearsW((S.tick - x.t) / 360))}:</b> ${x.who != null ? esc(x.text).replace(esc(S._a.get(x.who).name), personBtn(x.who)) : esc(x.text)}${x.ev ? evLink(x.ev) : ''}</li>`)
      .concat(LA.gets.map(x => `<li>${esc(x.text)}${x.ev ? evLink(x.ev) : ''}</li>`));
    lines.push(`<div class="rel hero-ahead"><b>Если вы умрёте</b><ul>${rows.join('')}</ul>${LA.raise.some(x => x.how !== 'parent' && x.how !== 'named') ? '<p class="note">Назовите опекуна, пока живы: иначе детей возьмёт родня или деревня.</p>' : ''}</div>`);
  }
  if (k.small.length) {
    if (form === 'guardian') {
      const foe = typeof SIM.wardFoe === 'function' ? SIM.wardFoe(S, a) : null; // разбор 2: not the one who turned against you
      const near = (g ? g.members : []).map(id => S._a.get(id)).filter(o => o && o.id !== a.id && o.id !== a.spouse && o !== foe && o.age >= 20 && o.age < 60)
        .sort((x, y) => (y.trust[a.id] || 0) - (x.trust[a.id] || 0)).slice(0, 6);
      lines.push(near.length ? `<p class="rel"><b>Кого просить в опекуны:</b> ${near.map(o => `<button type="button" class="evlink" data-hero-cmd="guardian:${o.id}">${esc(o.name)}</button>${(o.trust[a.id] || 0) > 0.15 || o.mother === a.mother && a.mother ? '' : ' <small>(не так близок)</small>'}`).join(', ')}</p>` : '<p class="note">Просить некого.</p>');
      acts.push(`<button type="button" data-hero-form="">Не сейчас</button>`);
    } else if (g) acts.push(`<button type="button" data-hero-form="guardian">Назвать опекуна</button>`);
    acts.push(a.feedKids ? `<button type="button" data-hero-cmd="feed:stop" title="Дети едят из общего амбара, как все">Кормить из общего</button>` : `<button type="button" data-hero-cmd="feed" title="Дети едят из вашего запаса прежде общего амбара">${esc(SIM.feedLabel(S, a))}</button>`);
  }
  if (g && g.home && g.leader !== a.id && (a.spouse || k.small.length) && (g.thirst || g.sick || form === 'move')) { // a move is for a village in trouble; otherwise it waits under «Другие пути»
    if (form === 'move') {
      const vs = S.groups.filter(o => o.home && !o.dead && o.id !== g.id).sort((x, y) => Math.hypot(x.home.x - a.x, x.home.y - a.y) - Math.hypot(y.home.x - a.x, y.home.y - a.y)).slice(0, 5);
      lines.push(`<p class="rel"><b>Куда перебраться:</b></p><ul>${vs.map(o => { const bad = [o.thirst ? 'жажда' : '', o.sick ? 'мор' : '', o.treasury < o.members.length * 2 ? 'мало хлеба' : '', (S.hostility[SIM.key ? SIM.key(o.id, g.id) : ''] || 0) > 0.55 ? 'вражда с нами' : ''].filter(Boolean); return `<li><button type="button" class="evlink" data-hero-cmd="move:${o.id}">«${esc(o.name)}»</button>, ${o.members.length} чел.${bad.length ? ` <small>${esc(bad.join(', '))}</small>` : ''}</li>`; }).join('')}</ul>`);
      acts.push(`<button type="button" data-hero-form="">Не сейчас</button>`);
    } else acts.push(`<button type="button" data-hero-form="move" title="Уйти всей семьёй в другую деревню: от жажды, мора или голода">Перебраться с семьёй</button>`);
  }
  const treeHtml = typeof FAMILY_TREE !== 'undefined'
    ? FAMILY_TREE.renderHtml(a.id, { compact: true, hideIfEmpty: true })
    : '';
  if (!lines.length && !acts.length && !treeHtml) return '';
  return `<div class="rel"><b>Семья</b>${lines.join('')}${acts.length ? `<div class="fbtn">${acts.join('')}</div>` : ''}${treeHtml ? `<details class="ft-details" open><summary>Древо рода</summary>${treeHtml}</details>` : ''}</div>`;
}

/* ----- the forms: a deal from a place or from a person ----- */
function millForm(a, g) {
  const f = HERO_UI.form, grain = f.grain ?? Math.min(5, Math.floor(a.wealth)), days = f.days ?? 20, rent = f.rent ?? 1, years = f.years ?? 5;
  const d = { kind: 'mill', from: a.id, to: g.id, grain, days, rent, years, until: S.tick + 360 };
  return `<div class="hero-form" data-form="mill"><b>Вклад в общую мельницу «${esc(g.name)}»</b>
    <p class="note">Зерно сейчас и дни работы на стройку; община платит зерном после каждой жатвы. Мельница должна встать за год.</p>
    <label>Зерна сейчас <input type="number" min="0" max="${Math.floor(a.wealth)}" step="1" data-f="grain" value="${grain}"></label>
    <label>Дней работы <input type="number" min="0" max="120" step="5" data-f="days" value="${days}"></label>
    <label>Плата в год, мер <input type="number" min="0.5" max="20" step="0.5" data-f="rent" value="${rent}"></label>
    <label>Лет платить <input type="number" min="1" max="20" step="1" data-f="years" value="${years}"></label>
    ${judgeHint(d)}
    <div class="fbtn"><button type="button" class="main" data-hero-send="mill">Предложить главе</button><button type="button" data-hero-form="">Не сейчас</button></div></div>`;
}
const RYAD_TITLE = { share: 'Взять поле исполу', lodge: 'Проситься на постой', pledge: 'Заложить поле или двор', shore: 'Берег для лодок у соседей' };
function ryadDraft(a, f) {
  const d = { kind: f.kind, from: a.id, to: f.to, years: f.years || (f.kind === 'pledge' ? 2 : 3) };
  if (f.kind === 'share') d.field = f.field;
  if (f.kind === 'pledge') { d.lender = f.to; d.grain = f.grain || 5; if (f.field != null) d.field = f.field; else d.house = a.house; }
  if (f.kind === 'lodge') { const O = S._a.get(f.to); d.house = O && O.house; d.rent = f.rent || 1; }
  d.until = S.tick + 360 * d.years;
  return d;
}
function ryadForm(a, g) {
  const f = HERO_UI.form, O = f.to != null && S._a.get(f.to);
  const d = ryadDraft(a, f);
  const fields = f.kind === 'share' && O ? g.fields.filter(x => x.owner === O.id && !x.pledge && !x.share) : f.kind === 'pledge' ? g.fields.filter(x => x.owner === a.id && !x.pledge && !x.share) : [];
  if ((f.kind === 'share' || f.kind === 'pledge') && f.field == null && fields.length && !(f.kind === 'pledge' && f.house)) { f.field = fields[0].c; d.field = f.field; }
  const who = f.kind === 'shore' ? '' : O ? `с ${personBtn(O.id)}` : '';
  return `<div class="hero-form" data-form="ryad"><b>${esc(RYAD_TITLE[f.kind])} ${who}</b>
    ${f.kind === 'share' || f.kind === 'pledge' ? (fields.length ? `<label>Поле <select data-f="field">${fields.map((x, i) => `<option value="${x.c}"${x.c === f.field ? ' selected' : ''}>${i + 1}-е поле${(x.fert || 0) >= 0.75 ? ', тучное' : (x.fert || 0) >= 0.45 ? ', доброе' : ', скудное'}</option>`).join('')}</select></label>` : '<p class="note">Подходящего поля нет.</p>') : ''}
    ${f.kind === 'pledge' ? `<label>Взять зерна <input type="number" min="1" max="60" step="1" data-f="grain" value="${d.grain}"></label>` : ''}
    ${f.kind === 'lodge' ? `<label>Платить в год, мер <input type="number" min="0" max="10" step="0.5" data-f="rent" value="${d.rent}"></label>` : ''}
    <label>Лет <input type="number" min="1" max="10" step="1" data-f="years" value="${d.years}"></label>
    ${judgeHint(d)}
    <div class="fbtn"><button type="button" class="main" data-hero-send="ryad">Рядиться</button><button type="button" data-hero-form="">Не сейчас</button></div></div>`;
}
function heroActions(a, g, opts = {}) {
  if (HERO_UI.form) {
    if (HERO_UI.form.type === 'mill' && g && g.home) return millForm(a, g);
    if (HERO_UI.form.type === 'ryad' && g && g.home) return ryadForm(a, g);
  }
  const acts = [];
  if (g && g.home) {
    const mill = SIM.millView ? SIM.millView(S, g) : null;
    if (!a.shel && !a.house && lodgeHosts(a, g).length) acts.push(`<button type="button" data-hero-pick="lodge" title="Жить в чужой избе и платить хозяину зерном, пока нет своей">Проситься на постой</button>`);
    if (g.fields.some(x => x.owner != null && x.owner !== a.id && !x.pledge && !x.share)) acts.push(`<button type="button" data-hero-pick="share" title="Пахать чужое поле за половину урожая">Взять поле исполу</button>`);
    if (g.fields.some(x => x.owner === a.id && !x.pledge && !x.share) || a.house) acts.push(`<button type="button" data-hero-pick="pledge" title="Занять зерна у богатого соседа под залог своего поля или двора">Занять зерна под залог</button>`);
    if (!(mill && mill.mill) && S.river && g.fields.length && a.wealth >= 2) acts.push(`<button type="button" data-hero-form="mill" title="Вложить зерно и работу в общую мельницу; община будет платить вам зерном каждый год">Вклад в мельницу</button>`);
  }
  const own = heroOwnActs(a, g);
  // leaving one's people, the road and the guide's stan are a different life: moved to «Вести и тайны» when split
  const canMove = g && g.home && g.leader !== a.id && (a.spouse || heroKids(a).small.length) && !(g.thirst || g.sick);
  const moreActs = `${canMove ? '<button type="button" data-hero-form="move" title="Уйти всей семьёй в другую деревню">Перебраться с семьёй</button>' : ''}${own.acts}`;
  const risky = !opts.hideOther && g && moreActs ? `<details class="hero-more"><summary>Другие пути — переехать, уйти из общины, стать проводником</summary><div class="fbtn">${moreActs}</div></details>` : '';
  return `<div class="rel"><b>Что можно сделать</b>${acts.length || (!g && own.acts) ? `<div class="fbtn">${acts.join('')}${g ? '' : own.acts}</div>` : '<p class="note">Пока своим нечего предложить: живите и ждите, цель вверху подскажет следующий шаг.</p>'}${own.html}
    ${HERO_UI.pick ? `<p class="note">Выберите человека на карте или в списке: ${HERO_UI.pickList || ''}</p>` : ''}${risky}</div>`;
}
function heroOtherPathsHtml(a, g) {
  if (!g) return '';
  const own = heroOwnActs(a, g);
  const canMove = g.home && g.leader !== a.id && (a.spouse || heroKids(a).small.length) && !(g.thirst || g.sick);
  const moreActs = `${canMove ? '<button type="button" data-hero-form="move" title="Уйти всей семьёй в другую деревню">Перебраться с семьёй</button>' : ''}${own.acts}`;
  if (!moreActs) return '';
  return `<details class="rel hero-more"><summary><b>Другие пути</b> <small class="note">переехать, уйти из общины, проводник</small></summary><div class="fbtn">${moreActs}</div></details>`;
}
function heroWrongHtml() {
  const how = S.hero.onWrong || '';
  return `<label class="hero-wrong" title="Ряд — уговор с соседом: поле исполу, постой, заклад. Если сосед его нарушит, как вы поступите?">Если сосед нарушит уговор <select data-hero-wrong>${[['', 'поступлю, как принято'], ['sue', 'пойду в суд'], ['feud', 'отвечу сам'], ['bear', 'стерплю']].map(([k, l]) => `<option value="${k}"${how === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
}
// КМ3: one's own trade — the sealed spring, the guide's stan, the road, shelter and a confession
function heroKnowsSealed(a, v) {
  if (!v) return false;
  if (v.ev && SIM.knowsEv(S, v.ev)) return true;
  const g = a.group && S._g.get(a.group);
  if (g && g.oldTales && g.oldTales[v.id]) return true;
  return Math.hypot(a.x - v.x, a.y - v.y) < 300;
}
const SEAL_ST = { sealed: 'завален камнями Прежних', digging: 'камни разбирают', bitter: 'вода пошла, но горькая', fresh: 'вода пресная', salt: 'вода осталась солёной' };
function heroOwnActs(a, g) {
  const v = SIM.ownView ? SIM.ownView(S) : null, acts = [], lines = [];
  const sv = v && v.sealed;
  if (sv && heroKnowsSealed(a, sv)) {
    lines.push(`<p class="rel"><b>${esc(sv.name)}</b>: ${esc(SEAL_ST[sv.st] || sv.st)}${sv.st === 'digging' ? `, сделано ${Math.round(100 * sv.dug / sv.need)} %` : ''}${sv.host && sv.st === 'fresh' ? `; земля «${esc(sv.host)}»` : ''}${sv.opener ? `; открыл${sv.opener ? 'и' : ''} ${esc(sv.opener)}` : ''}${evLink(sv.ev)} <button type="button" class="evlink" data-place="${sv.id}">на карте</button></p>`);
    if (sv.st === 'sealed' || sv.st === 'digging') acts.push(S.hero.dig ? `<button type="button" data-hero-cmd="dig:stop">Бросить копать</button>` : `<button type="button" data-hero-cmd="dig" title="Работать на камнях в свободные дни; родня и друзья помогут">Разбирать камни ключа</button>`);
  }
  if (a.guide) lines.push(`<p class="rel"><b>Стан проводника</b> у ${esc(a.guide.where)}: ${sexW(a, 'вывел', 'вывела')} ${a.guide.led}, за дорогу ${sexW(a, 'получил', 'получила')} ${esc(measW(a.guide.fees))}.</p>`);
  const L = g && S._a.get(g.leader);
  if (g && L && L.id !== a.id) {
    // the price of leaving (exiledBy): the village does not take back for five years one who left it
    const back = `«${g.name}» назад не возьмёт пять лет`;
    if (!a.guide) acts.push(heroTwoStep('guide', 'Уйти в проводники', `Уйти из общины и жить у родника или брода, водя путников? Поля не будет, кормят стан и дорога; ${back}.`));
    acts.push(heroTwoStep('leave', 'Уйти из общины', `Уйти из общины совсем? ${back}; примут ли другие — по родне и зерну.`));
  }
  if (!g && !a.guide) {
    if (!a.robber && aloneV()) acts.push(aloneV().n >= aloneV().need ? `<button type="button" class="main" data-hero-cmd="settle">Поставить свою деревню</button>` : `<button type="button" class="main" data-hero-cmd="seek"${aloneV().look ? ' disabled' : ''}>${aloneV().look ? 'Вы ищете людей' : 'Идти искать людей'}</button>`);
    acts.push(a.robWill !== undefined ? `<button type="button" data-hero-cmd="rob:stop">Бросить разбой</button>` : heroTwoStep('rob', 'Выйти на дорогу', 'Грабить путников? Поймают — могут повесить.'));
    acts.push(heroTwoStep('guide', 'Стать проводником', 'Поставить стан у родника или брода и водить путников?'));
    const near = S.groups.filter(o => o.home && !o.dead).sort((x, y) => Math.hypot(x.home.x - a.x, x.home.y - a.y) - Math.hypot(y.home.x - a.x, y.home.y - a.y)).slice(0, 4);
    lines.push(`<p class="rel"><b>Просить приюта:</b> ${near.map(o => `<button type="button" class="evlink" data-hero-cmd="asylum:${o.id}">«${esc(o.name)}»</button>`).join(' ')}</p>`);
    const robbed = Object.keys(a.robbedFrom || {}).map(id => S._g.get(+id)).filter(o => o && !o.dead && o.home);
    if (robbed.length) lines.push(`<p class="rel"><b>Прийти с повинной:</b> ${robbed.map(o => `<button type="button" class="evlink" data-hero-cmd="confess:${o.id}">в «${esc(o.name)}»</button>`).join(' ')} <small>вира — вдвое против отнятого</small></p>`);
  }
  return { acts: acts.join(''), html: lines.join('') };
}
function heroTwoStep(cmd, label, ask) {
  // the question and its price are written under «Да: …», not only in a hover title: an iPad has no hover
  return HERO_UI.sure === cmd ? `<button type="button" class="main" data-hero-cmd="${cmd}" title="${esc(ask)}">Да: ${esc(label.toLowerCase())}</button>${ask ? `<span class="sure-ask">${esc(ask)}</span>` : ''}` : `<button type="button" data-hero-sure="${cmd}" title="${esc(ask)}">${esc(label)}</button>`;
}
const OWN_LABEL = { elder: 'позвать вождей', mut: 'зайти вечером', call: 'позвать людей', visit: 'сходить в гости', fold: 'увести деревню', promise: 'дать слово сходу', vouch: 'просить поручиться', favor: 'помочь', feast: 'задать пир', challenge: 'выйти против вождя', split: 'увести своих и ставить деревню', court: 'свататься', guardian: 'просить в опекуны', feed: 'кормить детей из своего', 'feed:stop': 'кормить детей из общего', move: 'перебраться с семьёй', dig: 'разбирать камни ключа', 'dig:stop': 'бросить копать', guide: 'уйти в проводники', leave: 'уйти из общины', seek: 'идти искать людей', settle: 'поставить свою деревню', rob: 'выйти на дорогу', 'rob:stop': 'бросить разбой', asylum: 'просить приюта', confess: 'прийти с повинной', chief: 'велеть деревне', give: 'отдать зерно в общий амбар', home: 'велеть ставить избу себе', svaty: 'послать сватов', vira: 'предложить виру', shrine: 'принести дар святилищу', convert: 'принять веру деревни', unpriest: 'отставить жреца', kinbread: 'отправить хлеба родне', wed: 'справить свадьбу', dole: 'отдать в общий амбар', haul: 'велеть возить брёвна' };
// a pick of whom to deal with: from the hero's own community
// who fits the ряд being picked: '' if he does, else why not (one rule for the list, the person card and the map)
function pickWhy(kind, a, m) {
  const g = a && a.group && S._g.get(a.group);
  if (!g || !m || m === a || m.dead) return 'не годится';
  if (m.group !== g.id) return `${m.name} не из вашей деревни`;
  if (m.age < 16) return `${m.name} ещё мал${sexW(m, '', 'а')}`;
  if (kind === 'lodge') return m.house && (g.houses || []).some(h => h.id === m.house && h.owner === m.id) ? '' : `у ${SIM.nameCase(m, 'genitive')} нет своей избы`;
  if (kind === 'share') return g.fields.some(x => x.owner === m.id && !x.pledge && !x.share) ? '' : `у ${SIM.nameCase(m, 'genitive')} нет свободного поля`;
  return m.wealth > 10 ? '' : `у ${SIM.nameCase(m, 'genitive')} нет лишнего зерна`;
}
// the picking lasts while the hero's pane asks for it; a month later it is forgotten
function pickOn() {
  if (HERO_UI.pick && HERO_UI.pickT != null && S && (S.tick < HERO_UI.pickT || S.tick - HERO_UI.pickT > 30)) HERO_UI.pick = null;
  return HERO_UI.pick;
}
function pickList(kind, a, g) {
  HERO_UI.pickT = S.tick;
  const ok = g.members.map(id => S._a.get(id)).filter(m => m && !pickWhy(kind, a, m));
  return ok.sort((x, y) => (a.trust[y.id] || 0) - (a.trust[x.id] || 0)).slice(0, 8).map(m => `<button type="button" class="evlink" data-hero-with="${m.id}">${esc(m.name)}</button>`).join(', ') || 'подходящих нет';
}

/* ----- the pane ----- */
let heroKey = '';
const HERO_SUBTABS = [
  ['yard', 'Двор и дело'],
  ['family', 'Семья и род'],
  ['power', 'Власть и слова'],
  ['news', 'Вести и тайны']
];
function heroSetSubtab(tab) {
  if (!HERO_SUBTABS.some(([k]) => k === tab)) return;
  HERO_UI.subtab = tab;
  heroRender(true);
  if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
}
function heroRender(force) {
  const el = $('heroPane'); if (!el || !S) return;
  document.body.classList.toggle('campaign', heroOn());
  if (!force && el.contains(document.activeElement) && document.activeElement !== el) return; // do not pull a select from under the hand
  if (HERO_UI.msg && S.tick - (HERO_UI.msgT || 0) > 3) HERO_UI.msg = ''; // the answer has come: the note is stale
  const sub = HERO_SUBTABS.some(([id]) => id === HERO_UI.subtab) ? HERO_UI.subtab : 'yard';
  const k = `${Math.floor(S.tick / 10)}|${S.hero ? S.hero.id + ':' + (S.hero.dead || 0) : ''}|${sub}|${(S.dayIntents || []).length}|${JSON.stringify(HERO_UI.form)}|${HERO_UI.pick}|${HERO_UI.msg}|${typeof oathRenderKey === 'function' ? oathRenderKey() : ''}|${typeof sceneRenderKey === 'function' ? sceneRenderKey() : ''}|${typeof chanceRenderKey === 'function' ? chanceRenderKey() : ''}|${typeof bizRenderKey === 'function' ? bizRenderKey() : ''}|${typeof daylifeRenderKey === 'function' ? daylifeRenderKey() : ''}|${typeof chronicleRenderKey === 'function' ? chronicleRenderKey() : ''}|${typeof talesRenderKey === 'function' ? talesRenderKey() : ''}`;
  if (!force && k === heroKey) return;
  heroKey = k;
  if (S.hero && S.hero.dead && HERO_UI.waiting && HERO_UI.waiting.since === S.hero.since) { el.innerHTML = heroWaitHtml(); return; }
  if (!S.hero || (S.hero.dead && S.hero.ended)) { el.innerHTML = heroStartHtml(); return; } // разбор 2: an undecided death keeps the way back to the heir screen
  if (S.hero.dead) { el.innerHTML = '<p class="note">Жизнь героя окончена. Выберите, за кого из детей продолжить.</p><div class="fbtn"><button type="button" data-hero-death>Открыть</button></div>'; return; }
  const a = heroA(), g = a.group && S._g.get(a.group);
  // the path of a life is the plan; here only what it does not say (debt, a blood feud, no people, thirst)
  const needs = heroNeeds(a, g).filter(n => !['Семья', 'Дети', 'Нет крыши', 'Хлеб'].includes(n[0]));
  const path = typeof heroPath === 'function' ? heroPath(a, g) : [], cur = path.find(x => !x.done);
  // КМ8: the work the player chose comes first; the path of a life folds into one line under it
  const work = typeof seasonParts === 'function' && seasonParts(a), list = `<ol>${path.map(x => `<li class="${x.done ? 'done' : x === cur ? 'now' : ''}">${x.done ? '✓ ' : ''}${esc(x.title)}${x === cur ? ` <small>— ${esc(x.now)}</small>` : ''}</li>`).join('')}</ol>`;
  const pathHtml = !path.length ? '' : work ? `<details class="rel hero-path"><summary><b>Путь жизни</b> <small class="note">${cur ? `веха ${path.indexOf(cur) + 1} из ${path.length}: ${esc(cur.title.toLowerCase())}` : 'пройден'}</small></summary>${list}</details>`
    : `<div class="rel hero-path"><b>Путь жизни</b>${list}</div>`;

  const fullUi = document.body.classList.contains('full-ui');
  const oathV = typeof oathHeroView === 'function' ? oathHeroView() : null;
  const oathCnt = oathV ? oathV.open : 0;
  const oathUrg = !!(oathV && oathV.given.some(o => o.dueIn != null && o.dueIn <= 7));
  const subBar = `<div class="hs-subtabs" role="tablist" aria-label="Разделы героя">${HERO_SUBTABS.map(([id, lbl]) => {
    const badge = id === 'power' && oathCnt > 0 ? `<em class="hs-subtab-b${oathUrg ? ' is-urg' : ''}">${oathCnt}</em>` : '';
    return `<button type="button" role="tab" class="hs-subtab${sub === id ? ' on' : ''}" data-hero-subtab="${id}" aria-selected="${sub === id}">${esc(lbl)}${badge}</button>`;
  }).join('')}</div>`;

  const panel = (id, body) => `<div class="hs-tab-panel" role="tabpanel" data-hero-panel="${id}" data-inactive="${sub === id ? '0' : '1'}"${sub === id ? '' : ' inert'}>${body}</div>`;

  // 1. Двор и дело
  const yardHtml = `
    ${typeof seasonPaneHtml === 'function' ? seasonPaneHtml(a) : ''}
    ${typeof heroScenesHtml === 'function' ? heroScenesHtml() : ''}
    ${fullUi && typeof heroChancesHtml === 'function' ? heroChancesHtml() : ''}
    ${typeof heroBusinessHtml === 'function' ? heroBusinessHtml() : ''}
    ${typeof heroDaylifeHtml === 'function' ? heroDaylifeHtml(a, g) : ''}
    ${heroSpendHtml(a)}
    ${heroActions(a, g, { hideOther: true })}
    ${heroOrdersHtml()}
    ${heroDeals(a)}
    ${heroRights(a)}
    ${pathHtml}
    ${needs.length ? `<div class="rel"><b>Беды</b><ul>${needs.map(([t, w]) => `<li><b>${esc(t)}.</b> ${esc(w)}</li>`).join('')}</ul></div>` : ''}
    ${heroSettingsHtml(a)}`;

  // 2. Семья и род
  const famBody = heroFamily(a, g) || `<div class="rel"><b>Семья</b><p class="note">${a.spouse ? 'Семья под одной крышей.' : `${sexW(a, 'Не женат', 'Не замужем')}. Посвататься можно через карточку жителя на карте.`}</p></div>`;

  // 3. Власть и слова
  const powerBlocks = [
    typeof heroRolesHtml === 'function' ? heroRolesHtml(a, g) : '',
    typeof chiefRightsHtml === 'function' ? chiefRightsHtml() : '',
    typeof chiefOrdersHtml === 'function' ? chiefOrdersHtml() : '',
    typeof heroUnionHtml === 'function' ? heroUnionHtml(a) : '',
    typeof voiceCardHtml === 'function' ? voiceCardHtml(a) : '',
    typeof heroPowerHtml === 'function' ? heroPowerHtml(a, g) : '',
    typeof heroOathsHtml === 'function' ? heroOathsHtml() : ''
  ].filter(Boolean).join('') || '<div class="rel"><b>Власть и слова</b><p class="note">Сейчас нет открытых слов и сходов.</p></div>';

  // 4. Вести и тайны
  const wordInner = heroWordHtml(a);
  const wordFolded = wordInner ? `<details class="rel hero-word-fold"${HERO_UI.wordDraft ? ' open' : ''}><summary><b>Ваше слово</b> <small class="note">сказать деревне</small></summary>${wordInner}</details>` : '';
  const newsHtml = `
    ${typeof heroTalesHtml === 'function' ? heroTalesHtml() : ''}
    ${typeof heroFindHtml === 'function' ? heroFindHtml(a) : ''}
    ${typeof heroChronicleHtml === 'function' ? heroChronicleHtml() : ''}
    <div class="rel"><b>Последние вести</b> <small class="note">что дошло до вас</small>${heroKnows()}</div>
    ${heroOtherPathsHtml(a, g)}
    ${wordFolded}`;

  el.innerHTML = `${heroHead(a, g)}
    ${HERO_UI.msg ? `<p class="note hero-msg">${esc(HERO_UI.msg)}</p>` : ''}
    ${subBar}
    ${panel('yard', yardHtml)}
    ${panel('family', famBody)}
    ${panel('power', powerBlocks)}
    ${panel('news', newsHtml)}
    <div class="fbtn"><button type="button" data-hero-follow title="Камера летит к двору героя (C)">Показать ${sexW(a, 'его', 'её')}</button><button type="button" data-hero-intro title="Кто вы и как играть">Как играть</button><button type="button" data-full-ui title="Показать или скрыть панели наблюдателя: эпохи, уклад, линзы, рынок, развилки">${fullUi ? 'Скрыть лишние панели' : 'Все панели'}</button></div>`;
}
function heroStartHtml() {
  const ended = S.hero && S.hero.dead;
  const cand = S.agents.filter(a => a.age >= 16 && a.age < 40).sort((x, y) => x.id - y.id).slice(0, 12);
  return `${ended ? `<p class="rel">${esc(heroEndText())}</p>` : ''}
    <p class="rel">Проживите жизнь одного жителя острова. Герой живёт по тем же правилам, что и все: мир не ждёт и не подыгрывает. Когда герой умрёт, вы продолжите за одним из его детей.</p>
    ${typeof heroChooser === 'function' ? '<div class="fbtn"><button type="button" class="main" data-hero-choose>Выбрать героя</button></div>' : ''}
    <p class="note">Или выберите человека на карте и нажмите «Играть за него» в его карточке, или любого из этих:</p>
    <p class="rel">${cand.map(a => `<button type="button" class="evlink" data-hero-be="${a.id}">${esc(a.name)}, ${esc(yearsW(a.age))}${a.group && S._g.get(a.group) ? `, «${esc(S._g.get(a.group).name)}»` : ''}${a.spouse ? `, ${sexW(a, 'женат', 'замужем')}` : ''}</button>`).join(' ')}</p>`;
}
function heroEndText() {
  const p = SIM.personOf(S, S.hero.id);
  return `${p ? p.name : 'Герой'} — ${S.hero.ended || 'род прервался'}. Мир живёт дальше.`;
}

/* ----- choosing, the opening, the end ----- */
async function heroBecome(id, inherit) {
  const a = S._a.get(id); if (!a) return;
  if (mainRunner.busy) mainRunner.reset();
  playing = false; syncPlay();
  await mainRunner.setHero(id, inherit);
  if (typeof resetChoiceUi === 'function') resetChoiceUi();
  if (typeof sceneResetUi === 'function') sceneResetUi();
  // m81: the hero chooses himself where the world would have chosen for him (an order, so the seed and the record of
  // intentions still give one world)
  if (!inherit) await mainRunner.queueIntent({ id: `d${S.tick}-${id}`, day: S.tick, revision: 1, kind: 'decide', args: { on: true } });
  chronicle = null; seenEv = S.evId || 0;
  HERO_UI.form = null; HERO_UI.msg = ''; HERO_UI.introSeen = null;
  if (typeof OATH_UI !== 'undefined') { OATH_UI.form = OATH_UI.confirmOff = OATH_UI.highlight = OATH_UI.last = null; OATH_UI.cacheKey = ''; }
  if (!inherit && typeof speedTo === 'function' && viewMode === 'years') speedTo('days');
  if (typeof focusHeroYard === 'function') focusHeroYard({ force: true, showCard: true });
  else startPersonFollow(id);
  if (document.body.classList.contains('full-ui')) openHeroPane();
  else {
    document.querySelectorAll('.ptabs [data-p]').forEach(x => { const on = x.dataset.p === 'hero'; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); const pane = $('p-' + x.dataset.p); if (pane) pane.hidden = !on; });
    document.body.classList.add('drawer-closed');
    heroRender(true);
  }
  heroIntro();
  ui(true);
}
function openHeroPane() {
  const b = document.querySelector('.ptabs [data-p="hero"]');
  if (b && (!b.classList.contains('on') || document.body.classList.contains('drawer-closed'))) { document.body.classList.add('drawer-closed'); b.click(); }
  heroRender(true);
}
// «кто ты, что нужно, первые шаги»: the author found the prototype page unclear without it (КМ1.0)
function heroIntro() {
  const a = heroA(); if (!a) return;
  HERO_UI.introSeen = S.hero.id;
  const g = a.group && S._g.get(a.group);
  const land = SIM.landingView ? SIM.landingView(S) : null;
  const boat = land && land.boats.find(b => b.key === a.homeland || b.name === a.homeland) || (land && land.boats[0]);
  const first = a.bio && a.bio[0] && /Приплыва/.test(a.bio[0][2] || '');
  const path = typeof heroPath === 'function' ? heroPath(a, g) : [], cur = path.find(x => !x.done);
  const shore = first && S.tick < 2 && typeof strollReady === 'function' && strollReady() && SIM.strollCan(S).ok; // the saga begins among the people, not over a table (49-stroll)
  const box = $('focus'); box.style.setProperty('--c', C.slate);
  box.innerHTML = `<em>${S.hero.line && S.hero.line.length ? 'Род продолжается' : 'Кто вы'}</em><strong>${esc(a.name)}, ${esc(yearsW(a.age))}</strong>
    <p>${first ? `${sexW(a, 'Сошёл', 'Сошла')} на этот берег с первыми лодками${boat && boat.shore ? `, родом ${esc((Object.values(SIM.SHORES || {}).find(x => x.name === boat.shore) || {}).from || 'с берега ' + boat.shore)}` : ''}.` : ''} ${g ? `Ваша община — «${esc(g.name)}»${g.home ? '' : ', она ещё ищет место для деревни'}.` : 'Своих у вас нет.'}</p>
    ${S.hero.line && S.hero.line.length ? `<p>Вы продолжаете род: ${esc(S.hero.line.map(x => (SIM.personOf(S, x.id) || {}).name).filter(Boolean).join(' → '))} → ${esc(a.name)}. Что знали в семье, знаете и вы.</p>` : ''}
    <p><b>Ваша цель:</b> ${a.spouse && (k => k.grown.length + k.small.length)(heroKids(a)) ? 'выжить, вырастить детей и удержать дом' : a.spouse ? 'выжить, дождаться детей и вырастить их' : 'выжить, завести семью и вырастить детей'}. Когда вы умрёте, игра продолжится за вашим взрослым ребёнком.</p>
    <ul class="hero-how">
      <li><b>Вверху</b> — ваша цель сейчас и кнопка, которая делает следующий шаг.</li>
      <li><b>Справа внизу</b> — время: «Пауза», «Идти» и «До следующей сцены». Вашу паузу снимаете только вы.</li>
      <li><b>Слева, вкладка «Герой»</b> — всё о вас: семья, дела, права и вести. Хроника показывает только то, что дошло до вас.</li>
      <li><b>Мир не ждёт:</b> соседи живут сами, многое случится без вас. Ваши решения исполняются на рассвете.</li>
    </ul>
    ${cur ? `<p><b>Сейчас — ${esc(cur.title.toLowerCase())}.</b> ${esc(cur.now)}</p>` : ''}
    ${shore ? '<p>Лодка только что ткнулась в берег. Рядом люди, с которыми вам жить.</p>' : ''}
    <div class="acts">${shore ? '<button class="main" type="button" id="goShore">Сойти на берег</button>' : ''}<button${shore ? '' : ' class="main"'} id="go">Начать жить</button></div>`;
  box.hidden = false;
  $('go').onclick = () => { box.hidden = true; holdTime(false); resumeTime(); };
  if (shore) $('goShore').onclick = () => { box.hidden = true; holdTime(false); if (strollOpen({ shore: true })) STR.was.playing = true; else resumeTime(); };
}
function heroDeathPending() { return S.hero && S.hero.dead && HERO_UI.deathSeen !== S.hero.since && !S.hero.ended; }
// разбор 2: the heir screen was put away by a link in it (a cause, a person) and nothing is chosen yet: it comes back
function heroDeathBack() { return S.hero && S.hero.dead && !S.hero.ended && HERO_UI.deathOpen === S.hero.since && !(HERO_UI.waiting && HERO_UI.waiting.since === S.hero.since); }
function heroDeath() {
  const H = S.hero, p = SIM.personOf(S, H.id); if (!p) return;
  HERO_UI.deathSeen = H.since; HERO_UI.deathOpen = H.since;
  playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay();
  const ep = SIM.epitaph(S, p) || SIM.epitaph(S, H.id);
  const heirs = S.agents.filter(o => o.mother === H.id || o.father === H.id || (o.parents && o.parents.includes(H.id)));
  const small = heroSmall(H.id);
  const box = $('focus'); box.style.setProperty('--c', C.ink);
  box.innerHTML = `<em>${esc(SIM.date(H.dead, S.climate))}</em><strong>${esc(p.name)} ${sexW(p, 'умер', 'умерла')}</strong>
    ${ep ? `<p class="epitaph">${esc(ep.text || ep)}</p>` : ''}
    ${duskFireHtml(H)}
    ${H.waitHeir && HERO_UI.heirLost === H.since ? '<p><b>Наследник не дожил до взрослых лет.</b></p>' : ''}
    ${heirs.length || small.length ? '<p><b>За кого продолжить?</b></p>' : ''}
    ${heirs.length ? `<div class="acts hero-heirs">${heirs.map(c => `<button class="main" data-hero-heir="${c.id}">${esc(c.name)}, ${esc(yearsW(c.age))}<small>${esc(heirFuture(c))}</small></button>`).join('')}</div>` : ''}
    ${small.length ? `<p>${heirs.length ? 'Или ждать, пока подрастёт малый:' : 'Остались малые дети. Можно ждать, пока один из них подрастёт, и жить дальше за него:'}</p><div class="acts hero-heirs">${small.map(k => `<button data-hero-wait="${k.t}:${k.sex}">${k.sex === 'f' ? 'Дочь' : 'Сын'}, ${esc(yearsW((S.tick - k.t) / 360))}<small>${esc(smallFuture(k))}</small></button>`).join('')}</div>` : ''}
    ${!heirs.length && !small.length ? `<p>Род прервался. Мир живёт дальше без вас.</p><div class="acts"><button class="main" data-hero-end>Смотреть дальше</button></div>` : ''}`;
  box.hidden = false;
}

// the children of the dead hero who are still small (a ward keeps the true parents in mo0/fa0)
function heroSmall(id) { return (S.kids || []).filter(k => k.mo === id || k.fa === id || k.mo0 === id || k.fa0 === id); }
// what waits for a child: a married one with a household, one with a store, one who will need a wife
function heirFuture(c) {
  const kids = S.agents.filter(o => o.mother === c.id || o.father === c.id).length + (S.kids || []).filter(k => k.mo === c.id || k.fa === c.id).length;
  const g = c.group && S._g.get(c.group);
  return [c.spouse ? `${sexW(c, 'женат', 'замужем')}${kids ? `, детей ${kids}` : ', детей нет'}` : sexW(c, 'не женат', 'не замужем'), g ? `в «${g.name}»` : 'без общины', `запас ${measW(c.wealth)}`].join(' · ');
}
// ИВ8: right after a death the orphan is not yet taken in (the world does it on its next round): then the one who will
// take him, as the heir screen says it (fate), not «некому растить»
function smallFuture(k, fate) {
  const carer = S._a.get(k.mo) || S._a.get(k.fa), will = !carer && fate && fate.who != null && S._a.get(fate.who);
  const left = 15 - (S.tick - k.t) / 360, f = k.sex === 'f';
  return [carer ? `растёт у ${SIM.nameCase(carer, 'genitive')}` : will ? `растить возьмёт ${will.name}` : 'кто будет растить, решат родня и деревня',
    left > 0 ? `${f ? 'взрослой' : 'взрослым'} через ${yearsW(Math.ceil(left))}` : `вот-вот ${f ? 'станет взрослой' : 'станет взрослым'}`].join(' · ');
}
function speedTo(mode) { const r = document.querySelector(`input[name=sp][value="${mode}"]`); if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } }
// wait for a minor heir: the order goes through the day-boundary queue; the years run fast till he or she is grown
async function heroWait(t, sex) {
  const id = `w${S.tick}-${++HERO_UI.cmd}`;
  const view = await mainRunner.queueIntent({ id, day: S.tick, revision: 1, kind: 'heir', args: { t, sex } });
  if (!view) return;
  HERO_UI.waiting = { since: S.hero.since, t, sex };
  $('focus').hidden = true;
  speedTo('centuries');
  playing = true; syncPlay(); heroRender(true);
}
function heroWaitHtml() {
  const W = HERO_UI.waiting, k = (S.kids || []).find(x => x.t === W.t && x.sex === W.sex && x.heir === S.hero.id);
  return `<p class="rel">${k ? `Род ждёт, пока подрастёт ${W.sex === 'f' ? 'дочь' : 'сын'}${k.name ? ` ${esc(k.name)}` : ''}: ${esc(smallFuture(k))}.` : 'Ждём рассвета.'}</p><p class="note">Годы идут быстро. Когда наследник вырастет, вы продолжите за него.</p>`;
}

/* ----- the person card and places: a deal opens from a person or a place ----- */
function heroPersonActs(o) {
  if (!S) return '';
  if (!heroOn()) return o.age >= 16 ? `<div class="fbtn"><button type="button" data-hero-be="${o.id}">Играть за ${sexW(o, 'него', 'неё')}</button></div>` : '';
  const a = heroA();
  if (o.id === a.id) return '';
  if (pickOn() && !pickWhy(HERO_UI.pick, a, o)) return `<div class="fbtn"><button type="button" class="main" data-hero-with="${o.id}">${esc(RYAD_TITLE[HERO_UI.pick])} — с ${sexW(o, 'ним', 'ней')}</button></div>`;
  const where = meetHtml(o);
  const oathBlock = typeof oathPersonSectionHtml === 'function' ? oathPersonSectionHtml(o) : '';
  const dlBlock = typeof daylifePersonSectionHtml === 'function' ? daylifePersonSectionHtml(o) : '';
  if (o.group !== a.group) return where + oathBlock + dlBlock;
  const g = S._g.get(a.group), acts = [];
  if (g && g.home) {
    if (g.fields.some(x => x.owner === o.id && !x.pledge && !x.share)) acts.push(`<button type="button" data-hero-deal="share:${o.id}">Взять поле исполу</button>`);
    if (o.house && !a.house) acts.push(`<button type="button" data-hero-deal="lodge:${o.id}">Проситься на постой</button>`);
    if (o.wealth > 10 && (a.house || g.fields.some(x => x.owner === a.id))) acts.push(`<button type="button" data-hero-deal="pledge:${o.id}">Взять зерна в заклад</button>`);
  }
  return where + (acts.length ? `<div class="fbtn hero-card-acts">${acts.join('')}</div>` : '') + oathBlock + dlBlock;
}
// КМ11.1: where to find a person today — a request is a visit
function meetHtml(o, noPast) {
  const M = typeof SIM.visitView === 'function' && SIM.visitView(S, o.id);
  if (!M) return '';
  const uc = t => t.charAt(0).toUpperCase() + t.slice(1);
  const t = M.self ? `${uc(M.why)}: навестить кого-то можно, когда вернётесь.`
    : M.away ? `${o.name} нет дома: ${M.away}. Просить, свататься и рядиться — когда ${sexW(o, 'вернётся', 'вернётся')}.`
    : !M.ok ? `${uc(M.why)}.`
    : M.here && M.camp ? `${o.name} идёт с вами: поговорить можно у вечернего костра.`
    : M.here ? `Днём ${({ hay: 'на сенокосе', craft: 'за ремеслом' })[o.job] || JOB[o.job] || 'за своими делами'}; застать можно вечером, дома.`
    : `${M.gname ? `Живёт в «${M.gname}»` : `Живёт ${sexW(o, 'один', 'одна')}, без деревни`}, ${String(M.km).replace('.', ',')} км пути: чтобы о чём-то просить, придётся сходить — устанете.`;
  return `<p class="note hero-meet">${esc(t)}</p>${noPast ? '' : pastHtml(o)}`;
}
// КМ11.2: what lies between you — the meeting opens with the first of it
function pastHtml(o) {
  const P = typeof SIM.pastView === 'function' && SIM.pastView(S, o.id);
  if (!P || !P.list.length) return '';
  // ИВ6: open when something is still between you (a word, a ряд, a debt, a visit); a shared old event stays folded
  return `<details class="hero-past"${P.list[0].k !== 'ev' ? ' open' : ''}><summary>Что было между вами</summary>
    <p class="hero-past-said">При встрече ${esc(sexW(o, 'начнёт', 'начнёт'))} с этого: «${esc(P.said)}»</p>
    <ul>${P.list.map(x => `<li class="past-${x.tone}">${esc(x.fact)} <small>${esc(x.when)}</small>${x.ev && typeof evLink === 'function' ? evLink(x.ev) : ''}</li>`).join('')}</ul></details>`;
}
function heroPlaceActs(g, kind, extra) {
  if (!heroOn()) return '';
  const a = heroA();
  if (kind === 'mill' && a.group === g.id && !(SIM.millView && SIM.millView(S, g)?.mill)) return `<div class="fbtn"><button type="button" data-hero-form="mill">Вложиться в мельницу</button></div>`;
  if (kind === 'sealed') return (extra.st === 'sealed' || extra.st === 'digging') ? `<div class="fbtn">${S.hero.dig ? '<button type="button" data-hero-cmd="dig:stop">Бросить копать</button>' : '<button type="button" data-hero-cmd="dig">Разбирать камни ключа</button>'}</div>` : '';
  if (kind === 'field' && a.group === g.id && extra && extra.owner != null && extra.owner !== a.id && !extra.pledge && !extra.share) return `<div class="fbtn"><button type="button" data-hero-deal="share:${extra.owner}:${extra.c}">Взять это поле исполу</button></div>`;
  return '';
}

/* ----- clicks ----- */
// Switching to «Власть и слова» before 49-oaths.js opens #heroOathsPanel (zero duplicate panel!)
document.addEventListener('click', ev => {
  const oa = ev.target.closest && ev.target.closest('[data-oaths-open]');
  if (oa && S && heroOn()) {
    HERO_UI.subtab = 'power';
  }
}, true);
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-hero-subtab],[data-hero-word],[data-hero-cmd],[data-hero-sure],[data-hero-be],[data-hero-form],[data-hero-send],[data-hero-pick],[data-hero-with],[data-hero-deal],[data-hero-breach],[data-hero-cancel],[data-hero-follow],[data-hero-intro],[data-hero-heir],[data-hero-wait],[data-hero-end],[data-hero-death]');
  if (!t || !S) return;
  const a = heroA(), g = a && a.group && S._g.get(a.group);
  const ds = t.dataset;
  if (ds.heroSubtab) { heroSetSubtab(ds.heroSubtab); return; }
  if (ds.heroBe) { heroBecome(+ds.heroBe); return; }
  if (ds.heroFollow !== undefined && a) { if (typeof focusHeroYard === 'function') focusHeroYard({ force: true, showCard: true }); else startPersonFollow(a.id); return; }
  if (ds.heroIntro !== undefined) { heroIntro(); return; }
  if (ds.heroDeath !== undefined) { heroDeath(); return; }
  if (ds.heroHeir || ds.heroWait || ds.heroEnd !== undefined) HERO_UI.deathOpen = null; // a choice is made: the screen does not come back
  if (ds.heroHeir) { $('focus').hidden = true; heroInherit(+ds.heroHeir); return; }
  if (ds.heroWait) { const [t, sex] = ds.heroWait.split(':'); heroWait(+t, sex); return; }
  if (ds.heroEnd !== undefined) { $('focus').hidden = true; S.hero.ended = ds.heroEnd === 'stop' ? 'сага окончена по вашей воле' : 'род прервался'; mainRunner.queueIntent({ id: `end${S.tick}`, day: S.tick, revision: 1, kind: 'end', args: { how: ds.heroEnd === 'stop' ? 'stop' : 'none' } }); // ИВ8: the world keeps it (the line above shows it at once)
    chronicle = null; heroRender(true); ui(true); playing = true; syncPlay(); return; }
  if (!heroOn()) return;
  if (ds.heroWord !== undefined && a) { // «Слово героя» К1 (58-word)
    const inp = document.getElementById('heroWordText'), text = inp ? inp.value.replace(/\s+/g, ' ').trim() : '';
    if (!text) { HERO_UI.msg = 'Скажите хоть что-нибудь: любое слово, хоть чушь.'; HERO_UI.msgT = S.tick; heroRender(true); return; }
    HERO_UI.wordDraft = ''; heroOrder('word', { by: a.id, text: text.slice(0, 120) }, `сказать деревне «${text.slice(0, 40)}»`); return;
  }
  // a deal is thought over with the world paused
  if ((ds.heroForm || ds.heroPick || ds.heroWith || ds.heroDeal) && playing) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); }
  if (ds.heroForm !== undefined) {
    HERO_UI.form = ds.heroForm ? { type: ds.heroForm } : null; HERO_UI.pick = null;
    if (ds.heroForm === 'guardian' || ds.heroForm === 'court' || ds.heroForm === 'move') HERO_UI.subtab = 'family';
    else if (ds.heroForm) HERO_UI.subtab = 'yard';
    openHeroPane(); return;
  }
  if (ds.heroPick) { HERO_UI.pick = ds.heroPick; HERO_UI.form = null; HERO_UI.subtab = 'yard'; HERO_UI.pickList = g ? pickList(ds.heroPick, a, g) : ''; heroRender(true); return; }
  if (ds.heroWith) { HERO_UI.form = { type: 'ryad', kind: HERO_UI.pick || 'share', to: +ds.heroWith }; HERO_UI.pick = null; HERO_UI.subtab = 'yard'; openHeroPane(); return; }
  if (ds.heroDeal) { const [kind, to, field] = ds.heroDeal.split(':'); HERO_UI.form = { type: 'ryad', kind, to: +to, ...(field != null && { field: +field }) }; HERO_UI.pick = null; HERO_UI.subtab = 'yard'; openHeroPane(); return; }
  if (ds.heroCancel) { heroCancel(ds.heroCancel); return; }
  if (ds.heroSure) { HERO_UI.sure = ds.heroSure; heroRender(true); return; }
  if (ds.heroCmd) {
    HERO_UI.sure = null;
    const [cmd, arg] = ds.heroCmd.split(':'), args = { by: a.id };
    if (arg === 'stop') args.stop = true; else if (cmd === 'promise' || cmd === 'chief') args.k = arg; else if (cmd === 'give' || cmd === 'dole') args.v = +arg; else if (arg) args.to = +arg;
    const who = (cmd === 'court' || cmd === 'guardian' || cmd === 'favor' || cmd === 'vouch') && S._a.get(args.to), target = !who && args.to && S._g.get(args.to);
    HERO_UI.form = null;
    heroOrder(cmd, args, OWN_LABEL[cmd + (arg === 'stop' ? ':stop' : '')] + (who ? ` — ${who.name}` : target ? ` — «${target.name}»` : cmd === 'chief' ? ` — ${t.innerText.split(':')[0].trim().toLowerCase()}` : ''));
    return;
  }
  if (ds.heroBreach) { heroOrder('breach', { deal: +ds.heroBreach, by: a.id }, 'нарушить ряд'); return; }
  if (ds.heroSend === 'mill' && g) {
    const f = HERO_UI.form;
    heroOrder('mill', { from: a.id, to: g.id, grain: +(f.grain ?? Math.min(5, Math.floor(a.wealth))), days: +(f.days ?? 20), rent: +(f.rent ?? 1), years: +(f.years ?? 5), until: S.tick + 360 }, `вклад в мельницу «${g.name}»`);
    return;
  }
  if (ds.heroSend === 'ryad') {
    const d = ryadDraft(a, HERO_UI.form), args = { kind: d.kind, from: a.id, to: d.kind === 'shore' ? d.to : d.to, years: d.years };
    if (d.field != null) args.field = d.field; if (d.house != null && d.kind === 'pledge' && d.field == null) args.house = typeof d.house === 'number' ? d.house : undefined;
    if (d.grain != null) args.grain = d.grain; if (d.rent != null) args.rent = d.rent;
    for (const k of Object.keys(args)) if (args[k] === undefined) delete args[k];
    heroOrder('ryad', args, RYAD_TITLE[d.kind].toLowerCase());
  }
});
document.addEventListener('change', ev => {
  const t = ev.target; if (!heroOn() || !t.closest) return;
  const form = t.closest('.hero-form');
  if (form && t.dataset.f && HERO_UI.form) { HERO_UI.form[t.dataset.f] = +t.value; heroRender(true); return; }
  if (t.dataset.heroGrieve !== undefined) heroOrder('grieve', { deal: +t.dataset.heroGrieve, ...(t.value && { how: t.value }) }, 'как ответить на обиду');
  else if (t.dataset.heroWrong !== undefined) heroOrder('grieve', { ...(t.value && { how: t.value }) }, 'как отвечать на обиды');
});
// the heir: a living child of the hero (the author's rule)
async function heroInherit(id) {
  const H = S.hero, c = S._a.get(id);
  if (!c || !(c.mother === H.id || c.father === H.id || (c.parents && c.parents.includes(H.id)))) return;
  await heroBecome(id, true);
}
// called from ui(): the pane, the opening and the end
function heroTick() {
  if (!S) return;
  const W = HERO_UI.waiting;
  if (W && S.hero && S.hero.since !== W.since && heroOn()) { // the heir has grown: the line goes on in him or her
    HERO_UI.waiting = null; speedTo('years'); playing = false; syncPlay();
    chronicle = null; seenEv = S.evId || 0; if (typeof focusHeroYard === 'function') focusHeroYard({ force: true, showCard: true }); else startPersonFollow(S.hero.id); openHeroPane(); heroIntro();
  } else if (W && S.hero && S.hero.since === W.since && !(S.kids || []).some(k => k.heir === S.hero.id) && !(S.dayIntents || []).some(d => d.kind === 'heir' && d.status === 'draft')) {
    HERO_UI.waiting = null; HERO_UI.heirLost = S.hero.since; HERO_UI.deathSeen = null; speedTo('years'); // the heir died a child: choose again
  }
  if ((heroDeathPending() || heroDeathBack()) && $('focus').hidden && !duskFilm()) heroDeath(); // first the fire (49-dusk), then the heirs
  heroRender(false);
  if (typeof heroGuideTick === 'function') heroGuideTick();
  if (typeof choiceTick === 'function') choiceTick();
  if (typeof daylifeTick === 'function') daylifeTick();
  if (typeof chancesTick === 'function') chancesTick();
  if (typeof chronicleTick === 'function') chronicleTick();
  if (typeof aimRender === 'function') aimRender(); // ИВ2
}
window.__labHero = id => heroBecome(id);
window.__labPause = () => { playing = CAMP_SPEED.ran = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); };
