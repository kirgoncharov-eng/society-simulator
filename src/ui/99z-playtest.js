/* ---------- ИВ8 «Живая проверка»: запись того, что делал игрок ----------
   Включается адресом страницы: index.html?playtest или ?playtest=И3 (код игрока, без имён). Пишет только то, что
   видно со стороны: нажатия, остановки, кто пустил время, приказы и откуда они, решения, которые решились сами,
   смерть героя и выбор наследника. Мир только читается: ни одна строка здесь не трогает S, кроме чтения.
   Запись копится в памяти и раз в 10 секунд — в localStorage (на случай, если вкладку закроют); кнопка в углу
   скачивает её файлом. Разбор — tools/playtest-summary.mjs, порядок проверки — docs/PLAYTEST.md. */
const PT = (() => {
  const q = new URLSearchParams(location.search);
  if (!q.has('playtest')) return null;
  const code = (q.get('playtest') || '').trim().slice(0, 16) || 'без кода';
  const t0 = performance.now(), log = [], KEY = 'lab.playtest';
  const now = () => Math.round(performance.now() - t0);
  const put = (k, d) => { log.push([now(), k, d || {}]); };
  const text = el => (el.innerText || el.textContent || el.getAttribute('aria-label') || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  // where on the screen a press happened: the place matters more than the button (card, «Моё дело», a stop, time)
  const AREAS = [['#campTimeDock', 'время'], ['#campAim', 'моё дело'], ['#focus', 'окно'], ['#card', 'карточка'],
    ['#heroPane,#p-hero', 'панель героя'], ['#campHud,#campTop,#campTopRight', 'верх'], ['#drawerShell', 'ящик'], ['#titleScreen,#worldSetup', 'начало'], ['canvas', 'карта']];
  const areaOf = el => { for (const [s, n] of AREAS) if (el.closest(s)) return n; return 'другое'; };
  const dataOf = el => { const o = {}; for (const a of el.attributes) if (a.name.startsWith('data-')) o[a.name.slice(5)] = a.value.slice(0, 40); return o; };
  const modalOf = () => { const m = $('focus')?.querySelector('.cm-modal'); const c = m ? [...m.classList].find(x => x.startsWith('cm-') && x !== 'cm-modal' && x !== 'cm-ornate') : null; return c ? c.slice(3) : 'окно'; };
  const st = { playing: null, ff: null, focus: false, hero: null, ended: null, last: null, asks: '' };
  let lastIn = null; // the last press or key, for the orders
  // who set time going or stopped it: the game changes time inside the handler of a press (syncPlay is called there), so
  // the press being handled is the cause. Of a press that presses another button (Пробел → «Пуск»), the outer one.
  let curIn = null;
  // a press made inside another is made in the same moment; one 150 ms later is a press of its own (a busy page may be late
  // to clear the last one)
  const hold = x => { if (!curIn || x.at - curIn.at > 150) { curIn = x; setTimeout(() => { if (curIn === x) curIn = null; }, 0); } };
  addEventListener('click', ev => {
    const el = ev.target.closest && ev.target.closest('button,a,[data-person],[data-ev],[role=tab],input[type=checkbox],canvas');
    if (!el || el.classList.contains('pt-badge')) return;
    const d = { t: el.tagName === 'CANVAS' ? 'карта' : text(el), area: areaOf(el), data: dataOf(el) };
    if (d.area === 'окно') d.modal = modalOf();
    lastIn = { at: now(), ...d }; hold(lastIn); put('click', d);
  }, true);
  addEventListener('keydown', ev => {
    if (![' ', 'Escape', 'Enter'].includes(ev.key) || ev.repeat) return;
    const k = ev.key === ' ' ? 'Пробел' : ev.key; lastIn = { at: now(), t: `клавиша ${k}`, key: k }; hold(lastIn); put('key', { k });
  }, true);

  // orders go through one door: heroOrder. Wrap it last, after the cards' wrapper (98) and everything else.
  if (typeof heroOrder === 'function') {
    const inner = heroOrder;
    heroOrder = async function (kind, payload, label) {
      const from = lastIn && now() - lastIn.at < 1500 ? { area: lastIn.area, modal: lastIn.modal, t: lastIn.t } : { area: 'само' };
      const ok = await inner.apply(this, arguments);
      put('order', { kind, label: String(label || '').slice(0, 80), from, ok: !!ok });
      return ok;
    };
  }

  if (typeof syncPlay === 'function') {
    const inner = syncPlay;
    syncPlay = function () { const r = inner.apply(this, arguments); timeSeen(window.event && curIn ? curIn : null); return r; };
  }
  function timeSeen(input) {
    if (typeof S === 'undefined' || !S || !(typeof heroOn === 'function' && heroOn())) return;
    const ff = typeof CHOICE !== 'undefined' && !!CHOICE.ff;
    if (playing === st.playing && ff === st.ff) return;
    const by = input ? { t: input.t, area: input.area, camp: input.data && input.data.camp, key: input.key, modal: input.modal } : { t: 'игра' };
    put('time', { on: !!playing, ff, held: typeof heldByPlayer !== 'undefined' && heldByPlayer, by, tick: S.tick });
    st.playing = playing; st.ff = ff;
  }

  // state read four times a second; only changes are written
  function sample() {
    if (typeof S === 'undefined' || !S) return;
    const on = typeof heroOn === 'function' && heroOn();
    const hero = on ? S.hero.id : null;
    if (hero !== st.hero) {
      const a = hero != null ? S._a.get(hero) : null;
      put('hero', { id: hero, name: a ? a.name : '', age: a ? Math.floor(a.age) : null, tick: S.tick, seed: S.seed });
      st.hero = hero;
    }
    const fv = !!$('focus') && !$('focus').hidden;
    if (fv !== st.focus) {
      if (fv) { const f = $('focus'); put('stop', { modal: modalOf(), title: text(f.querySelector('h2,h3,strong,.cm-title') || f).slice(0, 80), tick: S.tick }); }
      else put('stop-end', { tick: S.tick });
      st.focus = fv;
    }
    const ended = (S.hero && S.hero.ended) || null;
    if (ended !== st.ended) { put('ended', { why: ended, tick: S.tick }); st.ended = ended; }
    if (!on) return;
    timeSeen(null); // a change made outside syncPlay: the game's
    const L = typeof SIM.heroAsks === 'function' ? SIM.heroAsks(S) : null;
    const asks = L ? L.asks.map(x => x.id).join(',') : '';
    if (asks !== st.asks) { put('asks', { open: L.asks.map(x => ({ id: x.id, k: x.k, title: String(x.title || '').slice(0, 60), left: x.left })), tick: S.tick }); st.asks = asks; }
    const last = L && L.last;
    if (last && last.t !== st.last) { put('decided', { label: String(last.label || '').slice(0, 80), late: !!last.late, tick: S.tick }); st.last = last.t; }
  }
  setInterval(sample, 250);
  setInterval(() => { if (typeof S !== 'undefined' && S && S.hero) put('pulse', { tick: S.tick, playing: !!playing }); }, 15000);
  const dump = () => ({ format: 'isleborn-playtest-v1', code, model: SIM.MODEL.v, started: new Date(Date.now() - now()).toISOString(), ms: now(), log });
  setInterval(() => { try { localStorage.setItem(KEY, JSON.stringify(dump())); } catch (e) {} }, 10000);
  function download() {
    const blob = new Blob([JSON.stringify(dump())], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `playtest-${encodeURIComponent(code).replace(/[^a-z0-9]+/gi, '').slice(0, 24) || 'x'}-${Math.round(now() / 60000)}min.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const badge = document.createElement('button');
  badge.type = 'button'; badge.className = 'pt-badge'; badge.title = 'Идёт запись проверки. Нажмите, чтобы скачать её файлом';
  badge.textContent = `● запись · ${code}`; badge.addEventListener('click', ev => { ev.stopPropagation(); download(); });
  document.body.appendChild(badge);
  put('start', { code, model: SIM.MODEL.v, w: innerWidth, h: innerHeight });
  return { log, dump, download };
})();
window.__labPlaytest = PT;
