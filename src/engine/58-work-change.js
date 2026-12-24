// КМ8.1. Voluntary work only. A new order never settles a whole season or releases a promise.
const CHANGE_WORK = ['roof', 'hunt', 'field', 'learn', 'help', 'help2', 'serve', 'court', 'canvass'];

function heroWork(S, applying = false, personalOnly = false) {
  const a = heroDeciding(S), T = S.hero?.task, g = a && S._g.get(a.group);
  const blocked = why => ({ why, opts: [] });
  if (!a || !T || !g?.home || T.key !== seasonKey(S) || (T.g != null && T.g !== a.group))
    return blocked('Сначала выберите дело на сезон в своей деревне.');
  if (T.favor) return blocked('Вы обещали помочь двору. Сначала надо исполнить обещание.');
  if (!CHANGE_WORK.includes(T.k)) return blocked('Это дело связано с вашей должностью. Закончите его до смены занятия.');
  if (a.war || a.car || unfree(a)) return blocked('Сейчас вы не вольны выбирать работу в деревне.');
  if ((a.job === 'guard' || a.job === 'water') && !dutySub(S, g, a)) return blocked(a.job === 'guard' ? 'Сначала дождитесь смены на страже.' : 'Сегодня ваша очередь носить воду.');
  if (askOpen(S, 'case') || askOpen(S, 'season')) return blocked('Сначала ответьте на открытый вопрос о вашем деле.');
  if (!applying && seasonKey({ tick: S.tick + 1, climate: S.climate }) !== T.key)
    return blocked('Завтра новый сезон. Тогда можно выбрать дело заново.');
  const { opts, help } = seasonOptions(S, a, g, personalOnly);
  const choices = [];
  for (const [opt, label, detail] of opts) {
    if (!CHANGE_WORK.includes(opt) || opt === T.k || (T.k === 'help' && opt === 'help2')) continue;
    if (opt === 'roof' && g.woodCell == null && !(g.site?.kind === 'house' && g.site.forH === heroFamily(S, g, a)[0])) continue;
    const who = opt === 'learn' ? teacherFor(S, g, a)?.id : opt === 'help' || opt === 'help2' ? help[opt === 'help' ? 0 : 1]?.head : undefined;
    choices.push({ opt, label, detail, who });
  }
  const cost = T.stayDeal && !T.offered ? 'Если уйдёте сейчас, не закончите месяц помощи хозяину.'
    : T.cutter ? 'Совместная рубка закончится. Уже купленные брёвна останутся у вас.'
    : T.k === 'roof' ? ((S.hero.logs || 0) >= roofCost(g) ? 'Леса хватает. Можно заняться другим делом, очередь на избу сохранится.' : 'Собранные брёвна останутся у вас.')
    : T.k === 'help' ? 'Вы прекратите помогать двору. Заработанное доверие останется.' : '';
  return { opts: choices, cost, since: T.t };
}

function changeWork(S, o) {
  const H = S.hero, a = heroDeciding(S), old = H?.task;
  if (!a || a.id !== o.by || !old || old.t !== o.since || old.t >= S.tick)
    return { ok: false, why: 'герой или дело уже сменились' };
  const view = heroWork(S, true);
  const pick = view.opts.find(p => p.opt === o.opt && p.who === o.who);
  if (!pick) return { ok: false, why: view.why || 'это дело больше недоступно' };
  const x = { s: old.s, help: [], huntLuck: old.k === 'hunt' ? old.luck : old.huntLuck };
  x.help[o.opt === 'help2' ? 1 : 0] = pick.who;
  const r = seasonPick(S, a, x, o.opt, (why, ok) => ({ ok: ok !== false, why }));
  if (!r.ok) return r;
  const T = H.task;
  T.hid = a.id; T.g = a.group; T.changed = true;
  // Keep the previous material result visible without awarding end-of-season benefits.
  if (old.k === 'roof') caseNote(T, 'лес на избу — ' + String(Math.round((H.logs || 0) * 10) / 10).replace('.', ',') + ' из ' + roofCost(S._g.get(a.group)));
  if (old.k === 'hunt') caseNote(T, 'на промысле добыто ' + fmtM(old.got));
  // No rerolling a lean hunt or resetting the season's incident budget.
  T.huntLuck = x.huntLuck;
  T.cases = old.cases || 0;
  T.caseT = old.caseT ?? old.t;
  if (old.cutter) caseNote(T, timberAccount(S, old));
  if (old.k !== 'roof' && old.k !== 'hunt' && !old.cutter) caseNote(T, 'с рассвета новое дело — ' + pick.label);
  habitDrop(S, 'off');
  return { ok: true };
}
