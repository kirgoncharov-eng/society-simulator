/* ---------- ИВ2 «Моё дело на главном экране»: one aim, the nearest obstacle with people and numbers, 2–3 deeds ---------- */
// The main screen of the campaign is built round what the player is after, not round the engine's tabs. heroAim reads the
// views the engine already has (heroRoof, courtChoices, heroPower, heroGathering, heroFavors, heroPromises, heroWork,
// heroRival) and puts them in one card:
// - the aim: a roof, a wife or a husband, the votes of the gathering, water for the family, holding power, the children;
// - the obstacle now: who and how many (needs 12 votes, you have 8; Инзор follows Нури if Нури vouches);
// - 2–3 deeds that move it, each an order the hero already has (a work, a command, a form).
// Threats of the village come with a deed against them (take the family to water), or not at all. Read-only: the
// world is never touched, and nothing here draws a random number.
const AIM_TITLE = { water: 'Вода рядом', roof: 'Своя изба', spouse: ['Жена', 'Муж'], power: 'Место вождя', mut: 'Против вас', dusk: 'Успеть', hungry: 'Голодная зима', hold: 'Удержать власть', free: 'Ваша воля', bread: 'Хлеб семье', chief: 'Дело вождя', heir: 'Вырастить детей', elder: 'Старший на острове', craft: 'Своё дело', builder: 'Поднять деревню' };
// разбор 2: below this the season council calls the hero (58-habit); a family on so little needs bread before anything else
const AIM_SUPPER = 0.1; // measures eaten and lost before the order is carried out: with exactly the price at hand the deed would be refused
const AIM_LOW = 3;
const measG = v => { const r = Math.round(v * 10) / 10, n = Math.round(r); return `${String(r).replace('.', ',')} ${r === n ? pl(n, 'меры', 'мер', 'мер') : 'меры'}`; }; // «до одной меры»
const measN = v => { const r = Math.round(v * 10) / 10, n = Math.round(r); return `${String(r).replace('.', ',')} ${r === n ? pl(n, 'мера', 'меры', 'мер') : 'меры'}`; };
const aimTitle = (k, a) => Array.isArray(AIM_TITLE[k]) ? AIM_TITLE[k][a.sex === 'f' ? 1 : 0] : AIM_TITLE[k];
// a village the family could move to: has water (or no plague), takes them (the same reasons moveCmd weighs)
function aimRefuge(S, a, og, ok) {
  const sp = a.spouse && S._a.get(a.spouse), fam = [a].concat(sp && sp.group === a.group ? [sp] : []), kids = kidsOf(S, a);
  const at = og && og.home ? og.home : a, out = [];
  for (const g of S.groups) {
    if (g.dead || !g.home || g === og || !ok(g)) continue;
    const why = [];
    if (fam.some(m => exiledBy(S, m, g.id))) why.push('оттуда вас уже прогоняли');
    if (g.treasury < (g.members.length + fam.length + kids) * 2) why.push('там самим хлеба мало');
    if (og && (S.hostility[key(og.id, g.id)] || 0) > 0.55) why.push('она во вражде с вашей деревней');
    out.push({ g, d: Math.hypot(g.home.x - at.x, g.home.y - at.y), why });
  }
  out.sort((p, q) => p.d - q.d || p.g.id - q.g.id);
  return out;
}
// a favor in a few words: «Помочь им с избой (3 меры)», «Работать на них полтора месяца»
const aimFavor = f => { const s = f.need.act.split(/: | — |, а там/)[0].replace(/ \([^)]*\)$/, ''); return `${s}${f.need.give === 'grain' && !/\d/.test(s) ? ` (${String(Math.round(f.need.cost * 10) / 10).replace('.', ',')} ${pl(f.need.cost, 'мера', 'меры', 'мер')})` : ''}`; };
// the deeds: { k: 'work', opt } a season's work; { k: 'cmd', cmd, arg } an order; { k: 'form', form } / { k: 'pick', pick }
// a form of the hero's sheet; { k: 'sure', cmd } an order asked twice; { k: 'forest' } the felling on the map
function aimWork(S, a, opt, label) {
  const T = S.hero.task, W = heroWork(S);
  if (T && T.k === opt) return null;
  const p = W.opts.find(x => x.opt === opt);
  return p ? { k: 'work', opt, label: label || p.label } : null;
}
function aimOf(S, key, a, g) {
  const H = S.hero, P = heroPower(S), out = { key, title: aimTitle(key, a), block: '', who: [], acts: [] };
  const push = x => { if (x && out.acts.length < 3) out.acts.push(x); };
  if (key === 'free') { // nothing presses him
    out.goal = 'Главное сделано: дом, семья, своё место в деревне'; out.block = 'Дальше — что выберете сами: мельница, поле, своё дело, переезд.'; push({ k: 'open', label: 'Мой герой' });
    return out;
  }
  if (key === 'water') {
    const sp = a.spouse && S._a.get(a.spouse);
    const home = !!sp || kidsOf(S, a) > 0; // one who is alone has no family to lead away
    out.goal = `${home ? 'Семье' : 'Вам'} нужна вода: в «${g.name}» ${g.thirst ? 'жажда' : 'нет своего источника'}`;
    if (g.leader === a.id) { out.block = 'Вы глава: глава не уходит от своих. Деревне нужен колодец или новый берег.'; return out; }
    const R = aimRefuge(S, a, g, x => !x.thirst && !!x.wsrc), yes = R.find(r => !r.why.length), near = R[0];
    if (!R.length) { out.block = 'Уходить пока некуда: деревни с водой, которая вас примет, на острове нет. Если своя деревня найдёт воду, эта забота уйдёт сама.'; return out; }
    else if (yes === near) out.block = `Ближе всех с водой — «${yes.g.name}»: ${yes.g.members.length} человек, хлеба хватает, ${home ? `вашу семью${sp ? ` с ${nameCase(sp, 'instrumental')}` : ''}` : 'вас'} примут.`;
    else out.block = `Ближе всех с водой — «${near.g.name}», но ${near.why[0]}.${yes ? ` Примет «${yes.g.name}».` : ' Других, кто примет, нет.'}`;
    if (yes) push({ k: 'cmd', cmd: 'move', arg: yes.g.id, label: home ? `Увести семью в «${yes.g.name}»` : `Уйти в «${yes.g.name}»` });
    push({ k: 'form', form: 'move', label: 'Выбрать другую деревню' });
    return out;
  }
  if (key === 'roof') {
    const r = heroRoof(S), b = r && r.build, need = roofCost(g), logs = Math.round((H.logs || 0) * 10) / 10;
    out.goal = r.live === 'lodge' && r.host ? `Своя изба вместо постоя у ${r.host.name}` : r.live === 'parents' ? 'Своя изба, не у родителей' : r.live === 'kin' ? 'Своя изба, не у родни' : 'Своя изба вместо шалаша';
    const fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');
    if (b && b.stage === 'ready') out.block = 'Изба готова: к началу месяца вы переедете.';
    else if (b && b.stage === 'ordered') { // the chief ordered it (58-chief)
      out.block = `Вы велели ставить избу себе: ${chiefHomeWait(S, g, b)}.`;
      push(aimWork(S, a, 'serve', 'Работать на общину, пока ждёте'));
      return out;
    }
    else if (b && b.stage === 'frame') {
      const hands = g.members.map(id => S._a.get(id)).filter(m => m && m.job === 'build');
      out.block = `Сруб вашей избы — ${b.pct} %. ${hands.length ? `Ставят ${hands.slice(0, 3).map(m => m.name).join(', ')}${hands.length > 3 ? ` и ещё ${hands.length - 3}` : ''}.` : 'Сейчас на стройке никого: люди заняты другим.'}`;
      out.who = hands.slice(0, 3).map(m => m.id);
    } else if (b && b.stage === 'enough') {
      const head = g.yardNext && S._a.get(g.yardNext.head);
      out.block = b.next ? `Леса хватает: ${fmt(logs)} из ${need} возов. Ваша изба — следующая, деревня поставит её, когда освободятся руки.`
        : `Леса хватает: ${fmt(logs)} из ${need} возов. Но сперва деревня ставит избу ${head ? nameCase(head, 'genitive') : 'другой семьи'}.`;
      if (head && !b.next) out.who = [head.id];
    } else {
      if (g.leader === a.id && !(H.logs > 0)) {
        // the chief has no season's work of his own, so no time to cut; the village builds for families
        out.block = a.spouse ? 'Вождю рубить лес некогда. Деревня ставит избы семьям по очереди: ваша семья в ней.'
          : `Вождю рубить лес некогда, а деревня ставит избы семьям: одинокому строиться самому. Своя изба придёт с женитьбой${aimHosts(S, a, g) ? ' — пока можно жить на постое' : ''}.`;
        const home = chiefHome(S, a, g); // изба вождю (58-chief): the village can raise it for him, out of turn
        if (home) { out.block = `Вождю рубить лес некогда, а деревня ставит избы семьям по очереди${a.spouse ? '' : ', и одинокому очереди нет'}. Можно велеть ей ставить избу вам прежде других — из общих брёвен.`; push({ k: 'cmd', cmd: 'home', label: chiefHomeLabel(home) }); }
        if ((r.live === 'shelter' || r.live === 'none') && aimHosts(S, a, g)) push({ k: 'pick', pick: 'lodge', label: 'Проситься на постой' });
        return out;
      }
      const T = H.task, cut = T && T.k === 'roof', rate = cut && T.days > 0 ? ((T.got || 0) + (T.bought || 0)) / T.days : 0, left = Math.max(0.1, need - logs);
      const C = cut && T.cutter != null && S._a.get(T.cutter);
      // what holds the logs back: no work on them, a partner with no grain to pay him, a watch or the water today
      const why = !cut ? ' Сейчас у вас другое дело: на избу брёвна не прибывают.'
        : C && a.wealth < 0.1 ? ` ${C.name} рубит за зерно, а платить вам нечем: брёвна не прибывают.`
        : !(T.days > 2) ? ' Рубка только началась.' : ' Брёвна пока не прибывают: вас ставят на другую работу.';
      out.block = `Брёвен ${fmt(logs)} из ${need} возов: не хватает ${fmt(left)}.${rate > 0.01 ? ` ${C ? `Вы с ${nameCase(C, 'instrumental')} возите` : 'Вы возите'} по ${fmt(rate)} в день — ещё дней ${Math.ceil(left / rate)}.` : why}`;
    }
    if (!(b && (b.stage === 'frame' || b.stage === 'ready'))) {
      if (!(b && b.stage === 'enough')) push(aimWork(S, a, 'roof', 'Рубить лес на избу'));
      if (!(b && b.stage === 'enough')) push(aimWork(S, a, 'pairRoof'));
      if (H.task && H.task.k === 'roof' && !(b && b.stage === 'enough')) push({ k: 'forest', label: 'Выбрать лес на карте' });
      if ((r.live === 'shelter' || r.live === 'none') && aimHosts(S, a, g)) push({ k: 'pick', pick: 'lodge', label: 'Проситься на постой' });
      if (b && b.stage === 'enough') push(aimWork(S, a, 'serve', 'Работать на общину, пока ждёте'));
      if (!out.acts.length) {
        const W = heroWork(S), noWood = g.woodCell == null && !(b && b.stage === 'enough');
        out.note = W.why || (noWood ? 'Рядом с деревней сейчас нет леса, который можно рубить: на избу рубить негде.' : '');
        if (noWood && !W.why && g.leader !== a.id) push({ k: 'form', form: 'move', label: 'Перебраться туда, где есть лес' });
      }
    }
    return out;
  }
  if (key === 'spouse') {
    const C = courtChoices(S, a.id, 8), yes = C.filter(c => c.likely), no = C.find(c => !c.likely);
    out.goal = a.sex === 'f' ? 'Выйти замуж: без мужа не будет детей и наследника' : 'Жениться: без жены не будет детей и наследника';
    const mourn = Math.ceil(360 - (S.tick - (a.widowT || -1e9)));
    if (mourn > 0) { out.block = `Год траура: свататься можно будет через ${mourn} ${pl(mourn, 'день', 'дня', 'дней')}.`; return out; }
    if (!C.length) {
      // the nearest village with free ones of the hero's years (the same who courtChoices would weigh), if it takes the family
      const free = x => x.members.filter(id => { const b = S._a.get(id); return b && b.sex !== a.sex && !b.spouse && b.age >= WED_AGE && b.age < 52 && !b.vow && !b.captive && !kin(a, b) && Math.abs(a.age - b.age) <= 14; }).length;
      const R = g.leader === a.id ? [] : aimRefuge(S, a, g, x => free(x) > 0), yes = R.find(r => !r.why.length);
      const wd = a.sex === 'f' ? ['жених', 'жениха', 'женихов'] : ['невеста', 'невесты', 'невест'];
      // разбор 3: a chief sends matchmakers instead — the bride comes to him
      // разбор 5: anyone sends matchmakers, not only a chief — a villager waited for years with «move away» as his only
      // deed, leaving his house; a chief's are an honour (58-chief chiefSvaty)
      const sv = chiefSvaty(S, a, g), svy = sv.find(c => c.ok), lead = g.leader === a.id;
      const Wd = wd[2].charAt(0).toUpperCase() + wd[2].slice(1);
      const svWord = svy && !lead ? (svy.moves ? ` Можно ${a.sex === 'f' ? `сосватать вас за ${nameCase(svy.b, 'accusative')}` : `послать сватов к ${nameCase(svy.b, 'dative')}`} из «${svy.g.name}»: ${fem(svy.b, 'он согласится', 'она согласится')}, жить вы будете у ${fem(svy.b, 'него', 'неё')}.` : ` Можно и не уходить: послать сватов — скорее согласится ${svy.b.name} из «${svy.g.name}», и ${fem(svy.b, 'он', 'она')} переедет к вам.`) : '';
      out.block = `Свободных по годам и поблизости нет.${yes ? ` Ближе всех они в «${yes.g.name}»: ${free(yes.g)} ${pl(free(yes.g), ...wd)}, и вашу семью там примут.` : R.length ? ` Ближе всех они в «${R[0].g.name}», но ${R[0].why[0]}.` : g.leader === a.id ? ` Вождь не уходит от своих, но может послать сватов в другую деревню.${svy ? ` Скорее согласится ${svy.b.name} из «${svy.g.name}».` : sv.length ? ` Пока никто не согласится: ${sv[0].b.name} из «${sv[0].g.name}» откажет — ${sv[0].why[0]}.` : ` Свободных ${wd[2]} ваших лет нет и в других деревнях.`}` : svy ? ` ${Wd} надо искать в других деревнях.`
        // разбор 5: the card sent him to «look in other villages» for years when there was no free one of his years on the
        // whole island: moving would not help, and it says so
        : sv.length ? ` ${Wd} есть в других деревнях, но сватам откажут: ${sv[0].b.name} из «${sv[0].g.name}» — ${sv[0].why[0]}.` : ` Нет их и в других деревнях. Остаётся ждать: кто-нибудь придёт в деревню или овдовеет.`}${svWord}`;
      out.who = [svy ? svy.b.id : sv[0] ? sv[0].b.id : null].filter(x => x != null);
      if (svy) push({ k: 'cmd', cmd: 'svaty', arg: svy.b.id, label: svatyLabel(S, svy) });
      if (yes) push({ k: 'cmd', cmd: 'move', arg: yes.g.id, label: `Перебраться в «${yes.g.name}»` });
      if (g.leader !== a.id && (yes || R.length)) push({ k: 'form', form: 'move', label: yes ? 'Выбрать другую деревню' : 'Перебраться в другую деревню' });
    }
    else {
      // a chief whom nobody would take when he comes himself sends matchmakers: a chief's house and the gifts weigh more
      const lead = g.leader === a.id, svy = !yes.length ? chiefSvaty(S, a, g).find(c => c.ok) : null;
      out.block = `Свободных поблизости — ${C.length}. ${yes.length ? `Скорее согласится ${yes[0].name}${yes.length > 1 ? ` (и ещё ${yes.length - 1})` : ''}.` : svy ? 'Если свататься самому, пока никто не согласится.' : 'Пока никто не согласится.'}${no && !(svy && svy.b.id === no.id) ? ` ${no.name} откажет${no.why && no.why[0] ? `: ${no.why[0]}` : ''}.` : ''}${svy ? lead ? ` Сватам вождя${svy.gift ? ' с дарами' : ''} ${svy.b.name} из «${svy.g.name}» не откажет: породниться с главой деревни — честь.` : ` Сватам${svy.gift ? ' с дарами' : ''} ${svy.b.name} из «${svy.g.name}» не откажет${svy.moves ? `: жить вы будете у ${fem(svy.b, 'него', 'неё')}` : ''}.` : ''}`;
      out.who = [yes[0], no, svy && svy.b].filter(Boolean).map(c => c.id).filter((x, i, A) => A.indexOf(x) === i);
      if (svy) push({ k: 'cmd', cmd: 'svaty', arg: svy.b.id, label: svatyLabel(S, svy) });
    }
    if (yes.length) push({ k: 'cmd', cmd: 'court', arg: yes[0].id, label: `Свататься к ${nameCase(S._a.get(yes[0].id) || yes[0], 'dative')}` });
    push(aimWork(S, a, 'court', 'Ходить на посиделки'));
    if (C.length) push({ k: 'form', form: 'court', label: a.sex === 'f' ? 'Все женихи' : 'Все невесты' });
    return out;
  }
  if (key === 'power') {
    const G = heroGathering(S), F = heroFavors(S), Pr = heroPromises(S);
    out.goal = `Встать во главе «${g.name}» вместо ${nameCase(S._a.get(P.L), 'genitive')}`;
    // «Зима против вождя» (58-winter-camp): where a spring gathering is held, the place is won in winter
    const C = winterCan(S), camp = C && C.fit ? C : null;
    if (P.cool && !camp) { out.block = `${ucFirst(P.coolWhy)}.`; return out; }
    const waver = G.list.find(x => x.side === 'waver' && x.swayBy === 'vouch') || G.list.find(x => x.side === 'waver' && x.sway);
    const fol = G.list.find(x => x.side === 'follow');
    const wf = waver && waver.swayBy === 'need' && F && F.list.find(x => x.id === waver.id && x.need);
    const wline = !waver ? '' : wf ? ` ${waver.name} колеблется. ${wf.need.text} — поможете, и ${waver.name} пойдёт за вами.`
      : ` ${waver.name} колеблется: ${waver.swayBy !== 'time' ? waver.sway : waver.sway.startsWith('совсем') ? 'хватит доброго слова или пира' : 'нужны время и дела: пир, помощь, честный ряд'}.`;
    if (G.win) out.note = `Голосов хватает: нужно ${G.needN} из ${G.of}, за вас ${G.n}. Можно выходить против вождя.`;
    else out.block = `Нужно ${G.needN} ${pl(G.needN, 'голос', 'голоса', 'голосов')} из ${G.of}, у вас ${G.n}.${G.guard ? ` У ${G.Lgen} в дружине ${G.guard}.` : ''}${wline || (fol ? ` ${fol.name} ${fol.why[0]}.` : '')}`;
    out.who = [P.L, waver && waver.id, fol && fol.id].filter(x => x != null);
    if (camp) {
      out.who = [P.L];
      if (camp.ok) {
        out.block = `Сейчас: зима, до большого схода восемь недель. На нём за вас должны встать ${camp.need} из ${camp.of}. Начнут зиму на вашей стороне ${camp.start}.`; out.note = null;
        push({ k: 'winter', label: 'Собрать деревню против вождя' });
      } else {
        out.block = /^(Вождя|В эту|До весны)/.test(camp.why) ? `Сейчас: собирайте своих. ${camp.why}` : camp.why;
        out.note = `Что успеете до зимы, с тем и начнёте. На вашей стороне ${camp.friends} из ${camp.of}${camp.friends < camp.warmMax ? `, хорошо бы ${camp.warmMax}` : ': больше заранее не собрать'}. Зерна на это дело ${fmtM(camp.grain)}${camp.grain < 12 ? ', хорошо бы 12' : ''}.${G.win && !P.cool ? ` А можно и не ждать: против вождя уже сейчас ${G.n} из ${G.of}.` : ''}`;
      }
    }
    if (G.win && !P.cool) push({ k: 'sure', cmd: 'challenge', label: camp && camp.ok ? 'Выйти против вождя сразу' : 'Выйти против вождя', tip: 'Сейчас за вас больше, чем нужно: власть ваша' });
    const v = waver && waver.swayBy === 'vouch' && G.list.find(x => x.canVouch && waver.sway.includes(nameCase(x, 'instrumental'))) || G.list.find(x => x.canVouch);
    if (v && G.vouchLeft) push({ k: 'cmd', cmd: 'vouch', arg: v.id, label: `Просить поручиться: ${v.name}` });
    const best = Pr && Pr.list.length < Pr.max ? Pr.can.filter(x => x.n > 0).sort((p, q) => q.n - p.n)[0] : null;
    const can = x => x.need && !x.need.busy && (x.need.give === 'work' || (x.need.give === 'logs' ? F.logs >= 3 : a.wealth >= x.need.cost + AIM_SUPPER));
    const f = F && !F.wait && (wf && can(wf) ? wf : F.list.find(can));
    if (f) push({ k: 'cmd', cmd: 'favor', arg: f.id, need: f.need.k, label: `${f.name}: ${aimFavor(f).charAt(0).toLowerCase()}${aimFavor(f).slice(1)}` });
    if (best) push({ k: 'cmd', cmd: 'promise', arg: best.k, label: `Обещать ${best.word} — этого ждут ${best.n}` });
    push(aimWork(S, a, 'canvass', 'Ходить по дворам, собирать своих'));
    if (!P.feastWait && a.wealth >= P.feast + AIM_SUPPER) push({ k: 'cmd', cmd: 'feast', label: `Задать пир (${fmtM(P.feast)})` });
    return out;
  }
  if (key === 'hold') {
    const R = heroRival(S);
    out.goal = `Удержать власть в «${g.name}»`;
    out.block = `${R.name} копает под вас: за ${fem(S._a.get(R.ch) || a, 'ним', 'ней')} ${R.n} из ${R.of}, для переворота нужно ${R.needN}.${R.cool ? ` Но деревня недавно выбирала, и ещё ${R.wait} нового вождя искать не станет.${R.split ? ' Увести своих можно и раньше.' : ''}` : ''}${R.rets ? ` В вашей дружине ${R.rets}.` : ''}${R.grievances ? ` Ропщут: ${String(R.grievances).replace(/[.\s]+$/, '').split('; ').slice(0, 2).join('; ')}.` : ''}`;
    out.who = [R.ch];
    if ((R.can || []).some(c => c.k === 'share') && a.wealth >= AIM_LOW) push({ k: 'share', lvl: 'low', label: `Убавить свою долю урожая (сейчас ${Math.round(g.take * 100)} %): ваш запас будет расти медленнее` });
    const fc = Math.max(0, (H.feastT || -1e9) + FEAST_COOL - S.tick), cost = feastCost(g);
    if (!fc && a.wealth >= cost + AIM_SUPPER) push({ k: 'cmd', cmd: 'feast', label: `Задать пир (${fmtM(cost)})` });
    push({ k: 'open', label: 'Что ещё можно сделать' });
    return out;
  }
  if (key === 'hungry') return hgrAim(S, a, g, out, push); // «Голодная зима» (58-hungry)
  if (key === 'mut') return mutAim(S, a, g, out, push); // «Против вас» (58-mut)
  if (key === 'dusk') return duskAim(S, a, g, out, push); // «Успеть» (58-dusk)
  if (key === 'elder') return elderAim(S, a, g, out, push); // «Старший на острове» (58-elder)
  if (key === 'craft') return craftAim(S, a, g, out, push); // «Своё дело» (58-aim-craft)
  if (key === 'builder') return builderAim(S, a, g, out, push); // «Поднять деревню»
  if (key === 'chief') return chiefAim(S, a, g, out, push); // Дело вождя (58-chief)
  if (key === 'bread') {
    const n = kidsOf(S, a), sp = a.spouse && S._a.get(a.spouse), chief = g.leader === a.id, sh = S.hero.share || 'mid';
    const common = g.treasury > g.members.length * 1.5; // the children eat from the common granary only while it holds this much (52-people)
    out.goal = 'Запас на исходе: семье нужен хлеб до урожая';
    out.block = `У вас ${measN(a.wealth)} — меньше ${AIM_LOW} мер${sp || n ? `, а кормить ${[sp && (sp.sex === 'f' ? 'жену' : 'мужа'), n && `${n} ${pl(n, 'ребёнка', 'детей', 'детей')}`].filter(Boolean).join(' и ')}` : ''}.`
      + `${a.feedKids ? ` Детей вы кормите из своего запаса${common ? ', хотя в амбаре хлеба хватает' : ''}.` : n && !common ? ` В амбаре «${g.name}» мало хлеба: детей кормите вы.` : ''}`
      + `${chief ? ` Ваша доля в общем хлебе — ${Math.round(g.take * 100)} %.` : ''}`;
    if (a.feedKids && common) push({ k: 'cmd', cmd: 'feed', arg: 'stop', label: 'Кормить детей из общего амбара' });
    if (chief && sh === 'low') push({ k: 'share', lvl: 'mid', label: 'Брать долю, как заведено' });
    else if (chief && sh === 'mid') push({ k: 'share', lvl: 'high', label: 'Взять львиную долю: недовольных прибавится' });
    push(aimWork(S, a, 'hunt')); push(aimWork(S, a, 'field'));
    if (!out.acts.length) out.note = chief ? 'Дело на сезон связано с властью: сменить его можно на совете нового сезона.' : 'Сменить дело на сезон можно на совете нового сезона.';
    return out;
  }
  if (key === 'heir') {
    const small = (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id), grown = S.agents.filter(o => o.mother === a.id || o.father === a.id);
    const old = small.reduce((m, k) => Math.max(m, (S.tick - k.t) / 360), 0), ward = (S.rights || []).some(r => r.what === 'ward' && r.of === a.id && r.end === undefined);
    out.goal = 'Вырастить детей: взрослый ребёнок продолжит род';
    const wf = ward && wardFoe(S, a);
    out.block = `Детей ${small.length}${small.every(k => k.name) && small.length < 5 ? ` (${small.map(k => k.name).join(', ')})` : ''}, ${old < 1 ? (small.length > 1 ? 'старший ещё младенец' : 'ещё младенец') : `старшему ${yrs(Math.floor(old))}`}: до 16 ещё ${yrs(Math.max(1, Math.ceil(16 - old)))}.${wf ? ` Опекуном вы назвали ${nameCase(wf, 'accusative')}, а ${fem(wf, 'он', 'она')} теперь против вас: если вы умрёте, детей ${fem(wf, 'возьмёт он', 'возьмёт она')}.` : ward ? '' : ' Опекун не назван: если вы умрёте, детей возьмёт кто придётся.'}${g.treasury < g.members.length * 1.5 && !a.feedKids ? ` В общем ${g.granary ? 'амбаре' : 'запасе'} хлеба мало: детей семья кормит сама.` : ''}`;
    if (!ward || wf) push({ k: 'form', form: 'guardian', label: wf ? 'Назвать другого опекуна' : 'Назвать опекуна' });
    if (wf) out.who = [wf.id];
    if (feedHelps(S, a, g)) push({ k: 'cmd', cmd: 'feed', label: feedLabel(S, a) });
    if (grown.length) out.who = grown.slice(0, 2).map(o => o.id);
    return out;
  }
  return out;
}
// the threats of the village that have a deed against them; the others the campaign does not show
function aimThreats(S, a, g, key) {
  const out = [];
  if (!g || !g.home) return out;
  if ((g.thirst || !g.wsrc) && key !== 'water' && g.leader !== a.id) {
    const yes = aimRefuge(S, a, g, x => !x.thirst && !!x.wsrc).find(r => !r.why.length);
    if (yes) out.push({ k: 'water', text: `В «${g.name}» нет воды`, act: { k: 'cmd', cmd: 'move', arg: yes.g.id, label: `Увести семью к воде: «${yes.g.name}»` } });
  }
  if ((g.sick || 0) > 0 && g.leader !== a.id) {
    const yes = aimRefuge(S, a, g, x => !(x.sick > 0)).find(r => !r.why.length);
    if (yes) out.push({ k: 'plague', text: `В «${g.name}» мор`, act: { k: 'cmd', cmd: 'move', arg: yes.g.id, label: `Увести семью от мора: «${yes.g.name}»` } });
  }
  if (key !== 'heir' && feedHelps(S, a, g))
    out.push({ k: 'famine', text: `Детям не хватает хлеба: у ${nameCase(S._a.get(a.spouse), 'genitive')} ${measN(S._a.get(a.spouse).wealth)}, в общем ${g.granary ? 'амбаре' : 'запасе'} ${measN(g.treasury)}`, act: { k: 'cmd', cmd: 'feed', label: feedLabel(S, a) } });
  if (g.leader === a.id && key !== 'hold') {
    const mem = g.members.map(id => S._a.get(id)).filter(Boolean), angry = mem.filter(m => m.id !== a.id && (m.res || 0) > 0.55).length;
    const fc = Math.max(0, (S.hero.feastT || -1e9) + FEAST_COOL - S.tick), cost = feastCost(g);
    if (angry / Math.max(1, mem.length - 1) >= 0.2 && !fc && a.wealth >= cost + AIM_SUPPER) out.push({ k: 'coup', text: `Недовольных вами ${angry} из ${mem.length}`, act: { k: 'cmd', cmd: 'feast', label: `Задать пир (${fmtM(cost)})` } });
  }
  // what was promised in winter: the term is near (58-winter-camp)
  for (const o of S.oaths || []) if (o.k === 'spring' && o.st === 'open' && o.by === a.id && key === 'chief') {
    const b = S._a.get(o.to), q = SPRING[o.what.w], d = o.due - S.tick; if (!b || o.what.w === 'peace') continue;
    out.push({ k: 'word', text: `Вы обещали ${q.text.replace('{A}', nameCase(b, 'accusative')).replace('{D}', nameCase(b, 'dative'))}. Осталось ${d} ${pl(d, 'день', 'дня', 'дней')}`, act: q.act ? { k: 'oath', id: o.id, label: q.act, tip: springTip(S, o) } : null });
  }
  return out.slice(0, 2);
}
// without a village (a guide by his stan, one who left, one cast out): the nearest villages, and what each will answer —
// asylumJudge is the very rule the order asylum runs, so the card does not promise what the village will refuse
const aimList = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} и ${l[l.length - 1]}` : l[0] || '');
function heroAimAlone(S, a) {
  const G = a.guide;
  const near = S.groups.filter(o => o.home && !o.dead).sort((x, y) => Math.hypot(x.home.x - a.x, x.home.y - a.y) - Math.hypot(y.home.x - a.x, y.home.y - a.y)).slice(0, 3);
  const V = aloneView(S), left = V && V.need - V.n, deed = [], doors = [], yes = [], no = [];
  for (const o of near) {
    const J = asylumJudge(S, a, o, true); (J.ok ? yes : no).push(J.ok ? `«${o.name}»` : `«${o.name}»: ${J.why[0]}`);
    doors.push({ k: 'cmd', cmd: 'asylum', arg: o.id, label: `${J.ok ? 'Прийти' : 'Просить приюта'} в «${o.name}»`, tip: J.ok ? `Примут: ${J.plus[0]}` : `Откажут: ${J.why[0]}`, ...(J.ok ? {} : { no: 1 }) }); // no: not the deed to press first
  }
  doors.sort((x, y) => /^Примут/.test(y.tip) - /^Примут/.test(x.tip)); // a village that takes him in comes before one that does not
  if (V && !G && left <= 0) deed.push({ k: 'cmd', cmd: 'settle', label: 'Поставить свою деревню', tip: 'Вы станете вождём. Первый год трудный: ни домов, ни поля' });
  else if (V && !G && !a.robber && !V.look) deed.push({ k: 'cmd', cmd: 'seek', label: 'Идти искать людей', tip: 'Уйдёте туда, где видели чужой дым. Это отнимет силы' });
  if (deed.length) doors.length = Math.min(2, doors.length); // three buttons and no more: the two likeliest doors and what he can do himself
  const acts = a.wealth < 1 && yes.length ? [...doors, ...deed] : [...deed, ...doors]; // a hungry one thinks of bread first
  const note = [yes.length ? `Примут в ${aimList(yes)}.` : '', no.length ? `Откажут в ${no.join('; в ')}.` : ''].filter(Boolean).join(' ') || null;
  const need = left === 1 ? 'одного' : left === 2 ? 'двоих' : 'троих', who = V && V.names.length ? `С вами ${left > 0 ? 'уже ' : ''}${aimList(V.names)}` : 'С вами пока никого';
  const block = G
    ? `Вы проводник у ${G.where}: ${G.led ? `${fem(a, 'вывел', 'вывела')} ${G.led} ${pl(G.led, 'человека', 'человек', 'человек')}, за дорогу ${fem(a, 'получил', 'получила')} ${fmtM(G.fees)}` : 'путников пока не водили'}. Своего поля нет: кормят стан и дорога.`
    : V ? left > 0 ? `Для своей деревни найдите ещё ${need}. ${who}.${V.look ? V.near ? ' Вы ищете: на дороге свежий след, рядом кто-то есть.' : ' Вы ищете, но вокруг пока никого.' : ''}${V.roof ? '' : ' Зимовать пока негде.'}` : `Сейчас: ${who[0].toLowerCase() + who.slice(1)}. Этого хватит на свою деревню.`
    : 'У вас нет своих: без деревни нет ни поля, ни крова.';
  return { key: 'road', title: G ? 'Стан проводника' : 'Своя жизнь без деревни', goal: G ? 'Водить путников или вернуться в деревню' : 'Собрать троих и поставить свою деревню или найти ту, где примут', block, note, acts, open: [], threats: [], who: [] };
}
// the price of feeding the children from one's own store: a third of a measure a child a month (families(), 52-people)
// «Кормить детей из своего запаса» only where it changes something: the store of the village no longer feeds them, their
// mother has nothing left, and he has (a mother feeds them from hers without any order, 52-people)
function feedHelps(S, a, g = S._g.get(a.group)) {
  if (!g || a.feedKids || a.wealth <= AIM_LOW || g.treasury > g.members.length * 1.5) return false;
  const w = a.spouse && S._a.get(a.spouse); return !!w && w.group === a.group && w.wealth < 2 && (S.kids || []).some(k => k.mo === w.id && k.fa === a.id);
}
function feedLabel(S, a) { const n = (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id).length; return `Кормить детей из своего запаса: ${fmtM(n * 0.33 * 12)} в год`; }
// is there anyone to ask for lodging: one of the village with a house of his own (as the pick list asks)
const aimHosts = (S, a, g) => g.members.some(id => { const m = S._a.get(id); return m && m !== a && m.age >= 16 && m.house && (g.houses || []).some(h => h.id === m.house && h.owner === m.id); });
// has the player himself reached for the chief's place: chosen the aim, gone round the yards, given his word to the gathering, or
// spent a winter on it. The game does not decide it for him
function powerWill(S) {
  const H = S.hero, g = (S._a.get(H.id) || {}).group;
  return H.aim === 'power' || !!(H.task && H.task.k === 'canvass') || !!(H.habit && H.habit.k === 'canvass') || !!(H.winters || []).length || (H.promises || []).some(p => p.g === g);
}
// the aims open to the hero now, the nearest first; pick: the one the player chose (kept while it stays open)
function heroAim(S, pick) {
  const H = S.hero, a = H && !H.dead && S._a.get(H.id); if (!a) return null;
  const g = a.group && S._g.get(a.group);
  if (g && !g.home) return { key: 'road', title: 'Осесть на острове', block: g.led ? `Сейчас: вы ведёте своих и ищете место. Как найдёте, поставите «${g.name}».` : `Община «${g.name}» ещё ищет берег: деревни пока нет.`, acts: [], open: [], threats: [], who: [] };
  if (!g) return heroAimAlone(S, a);
  const P = heroPower(S), r = heroRoof(S), R = g.leader === a.id ? heroRival(S) : null;
  const open = [];
  // a chief's own work is the village (Дело вождя): it comes first; his house, his wedding, his children are tabs beside it
  if (hgrOn(S) && g.leader === a.id) open.push('hungry'); // bread comes before everything
  if (mutOn(S) && g.leader === a.id) open.push('mut'); // his own place is at stake: nothing comes before it
  if (duskOf(S)) open.push('dusk'); // his last year
  if (elderOn(S)) open.push('elder'); // while the chiefs are choosing, this is what he is busy with
  if (g.leader === a.id) open.push('chief');
  const dry = (g.thirst || !g.wsrc) && g.leader !== a.id, wayOut = dry && aimRefuge(S, a, g, x => !x.thirst && !!x.wsrc).length;
  if (wayOut) open.push('water'); // nothing to do about it — not the first thing on the screen
  // a single chief gets his house through a family: the wedding comes first
  const wedFirst = g.leader === a.id && !a.spouse && a.age >= WED_AGE;
  if (wedFirst) open.push('spouse');
  if (r && r.live !== 'own') open.push('roof');
  if (!a.spouse && a.age >= WED_AGE && !wedFirst) open.push('spouse');
  const power = P && P.L && a.age >= 18 && g.members.length >= 4, mate = power && P.L === a.spouse;
  const will = power && !mate && powerWill(S);
  if (will) open.push('power');
  if (R && !R.quiet && R.you && !mutOn(S) && (R.level !== 'far' && !R.cool || R.split)) open.push('hold');
  if (a.wealth < AIM_LOW && (a.spouse || kidsOf(S, a))) open.push('bread');
  if ((S.kids || []).some(k => k.mo === a.id || k.fa === a.id)) open.push('heir');
  if (craftAimOn(S, a, g)) open.push('craft'); // a trade and a village raised by his thought: as good a life as any other (58-aim-craft)
  if (builderAimOn(S, a, g)) open.push('builder');
  if (dry && !wayOut) open.push('water');
  // the chief's place is an aim only for one who has chosen it. For the rest it is the last tab, and never the first thing on
  // the screen: a man who lives in peace with his chief is not told that his life is about throwing him down
  if (power && !will) { if (!open.length) open.push('free'); open.push('power'); }
  if (g.leader === a.id && !elderOn(S) && (elderCan(S) || H.head && !H.head.end)) open.push('elder'); // the great aim of a chief is seen from the first day, with what is still missing
  if (!open.length) return { ...aimOf(S, 'free', a, g), open: [], threats: aimThreats(S, a, g, null) };
  let key = pick && open.includes(pick) ? pick : open[0];
  let out = aimOf(S, key, a, g);
  // разбор 5: a wedding with nobody to court on the whole island stood first for years with no deed (up to 58 months
  // in the measure): it goes last, and what can be done comes first; the tab stays
  // (nor does the chief's place take the first one's seat unasked)
  if (key === 'spouse' && pick !== 'spouse' && !out.acts.length && open.some(k => k !== 'spouse' && (k !== 'power' || will))) {
    open.splice(open.indexOf('spouse'), 1); if (!will && open.at(-1) === 'power') open.splice(-1, 0, 'spouse'); else open.push('spouse'); key = open[0]; out = aimOf(S, key, a, g);
  }
  out.open = open.map(k => ({ key: k, title: aimTitle(k, a) }));
  out.threats = aimThreats(S, a, g, key);
  return out;
}
