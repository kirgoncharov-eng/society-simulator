/* ---------- КМ1.2 / КМ1.4: Authoritative World & Campaign Saves (IndexedDB + File, zero localStorage) ---------- */
const WORLD_STORE = (() => {
  const DB_NAME = 'isleborn-saves';
  const DB_VER = 1;
  const STORE_NAME = 'slots';
  const FORMAT = 'isleborn-save-v1';
  let dbPromise = null;

  function supported() {
    return typeof indexedDB !== 'undefined';
  }

  function openDB() {
    if (!supported()) return Promise.reject(new Error('IndexedDB недоступна в этом браузере'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbPromise = null; reject(req.error || new Error('Не удалось открыть хранилище')); };
    });
    return dbPromise;
  }

  function txOp(mode, fn) {
    return openDB().then(db => new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      let out;
      try { out = fn(store); } catch (e) { reject(e); return; }
      tx.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
      tx.onerror = () => reject(tx.error || new Error('Ошибка чтения или записи сохранения'));
      tx.onabort = () => reject(tx.error || new Error('Сохранение прервано'));
    }));
  }

  function metaOf(rec) {
    return {
      id: rec.id,
      title: rec.title || '',
      savedAt: rec.savedAt || 0,
      seed: rec.seed || 0,
      tick: rec.tick || 0,
      year: rec.year || 0,
      minute: rec.minute || 0,
      mode: rec.mode || 'observer',
      heroId: rec.heroId ?? null,
      heroName: rec.heroName || '',
      auto: !!rec.auto,
      bytes: rec.bytes || (rec.w ? rec.w.length : 0)
    };
  }

  async function buildRecord(slotId = 'slot-1', opts = {}) {
    // Always read the confirmed state from the single authoritative executor (worker or fallback)!
    // (a winter against the chief is played on the page's own world: the executor does not know its moves, 49-winter)
    const w = S && S.hero && (winOpen(S.hero.winter) || wooOpen(S.hero.woo) || nineOpen(S.hero.nine)) ? SIM.serialize(S) : await mainRunner.snapshot(S ? S.minute : 0);
    if (!w) throw new Error('Мир ещё не готов к сохранению');
    const year = Math.floor((S.tick || 0) / 360);
    const heroId = S.hero?.id ?? null;
    const heroAgent = heroId != null && S._a ? S._a.get(heroId) : null;
    const heroName = heroAgent ? heroAgent.name : '';
    const dateStr = SIM.date ? SIM.date(S.tick, S.climate) : `Год ${year}`;
    const defaultTitle = heroName
      ? `${heroName} · ${dateStr}`
      : `Остров #${S.seed} · ${dateStr}`;
    return {
      format: FORMAT,
      id: slotId,
      title: opts.title || defaultTitle,
      savedAt: Date.now(),
      auto: opts.auto ? 1 : 0, // written by itself (49-autosave)
      seed: S.seed,
      tick: S.tick,
      year,
      minute: S.minute || 0,
      mode: opts.mode || (heroId != null ? 'campaign' : 'observer'),
      viewMode: typeof viewMode !== 'undefined' ? viewMode : 'years',
      director: !!($('director')?.checked ?? true),
      heroId,
      heroName,
      bytes: w.length,
      w,
      fork: typeof forkSnap !== 'undefined' ? forkSnap : null,
      forkLabel: typeof forkLabel !== 'undefined' ? forkLabel : ''
    };
  }

  async function saveSlot(slotId = 'slot-1', opts = {}) {
    const rec = await buildRecord(slotId, opts);
    await txOp('readwrite', store => store.put(rec));
    return metaOf(rec);
  }

  async function loadSlot(slotId = 'slot-1') {
    const rec = await txOp('readonly', store => store.get(slotId));
    return rec || null;
  }

  async function listSlots() {
    if (!supported()) return [];
    const all = await txOp('readonly', store => store.getAll());
    return (all || []).map(metaOf).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  }

  async function deleteSlot(slotId) {
    await txOp('readwrite', store => store.delete(slotId));
  }

  function exportFile(rec) {
    const json = JSON.stringify(rec);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = rec.heroName ? rec.heroName.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-') : `island-${rec.seed || 0}`;
    a.href = url;
    a.download = `isleborn-${slug}-y${rec.year || 0}.isleborn.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { filename: a.download, bytes: json.length };
  }

  function parseFileText(text) {
    try {
      const parsed = JSON.parse(text);
      let rec;
      if (parsed && typeof parsed.w === 'string') {
        rec = parsed;
      } else if (parsed && typeof parsed === 'object' && parsed.seed != null && Array.isArray(parsed.agents)) {
        rec = {
          format: FORMAT,
          id: 'imported',
          title: `Остров #${parsed.seed}`,
          savedAt: Date.now(),
          seed: parsed.seed,
          tick: parsed.tick || 0,
          year: Math.floor((parsed.tick || 0) / 360),
          minute: parsed.minute || 0,
          w: text,
          bytes: text.length
        };
      } else {
        return { ok: false, error: 'Файл не похож на сохранение Isleborn.' };
      }
      // Validate restore round-trip before mutating active world
      const check = SIM.restore(rec.w);
      if (!check || !check.ter || !Array.isArray(check.groups)) {
        return { ok: false, error: 'Сохранение повреждено или от несовместимой версии.' };
      }
      return { ok: true, record: rec };
    } catch (e) {
      return { ok: false, error: 'Не удалось прочитать файл сохранения.' };
    }
  }

  function restoreRecord(rec) {
    if (!rec || typeof rec.w !== 'string') return { ok: false, error: 'Пустое сохранение.' };
    let next;
    try { next = SIM.restore(rec.w); }
    catch (e) { return { ok: false, error: 'Не удалось загрузить сохранение: несовместимый формат.' }; }
    playing = false;
    clockCredit = 0;
    if (SEA.on) seaExit();
    S = next;
    if (typeof viewMode !== 'undefined' && rec.viewMode && typeof MODE_DAY_MS !== 'undefined' && Object.hasOwn(MODE_DAY_MS, rec.viewMode)) {
      viewMode = rec.viewMode;
      const rad = document.querySelector(`input[name=sp][value="${viewMode}"]`);
      if (rad) rad.checked = true;
    }
    if ($('director') && rec.director !== undefined) $('director').checked = !!rec.director;
    if (typeof forkSnap !== 'undefined') {
      forkSnap = rec.fork || null;
      forkLabel = rec.forkLabel || '';
      if ($('back')) {
        $('back').disabled = !forkSnap;
        $('back').textContent = forkSnap ? `Вернуться к ${forkLabel}` : 'Вернуться';
      }
    }
    if (typeof introOpen !== 'undefined' && introOpen) {
      introOpen = false;
      if ($('focus')) $('focus').hidden = true;
    }
    resetView();
    if (typeof syncPlay === 'function') syncPlay();
    if (typeof V3 !== 'undefined' && V3.ready && typeof rebuildStatic === 'function') {
      rebuildStatic(S, performance.now());
    }
    if (typeof focusHeroYard === 'function') focusHeroYard({ force: true, now: true }); // a loaded life opens at the hero's yard, not over a strange shore
    return { ok: true, seed: S.seed, tick: S.tick, minute: S.minute || 0 };
  }

  function fmtSize(bytes) {
    if (!bytes) return '0 КБ';
    return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(2)} МБ` : `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  }

  async function refreshPanel() {
    const listEl = $('saveSlotsList');
    if (!listEl) return;
    if (!supported()) {
      listEl.innerHTML = '<p class="note">В этом браузере хранилище недоступно — пользуйтесь сохранением в файл.</p>';
      return;
    }
    try {
      const slots = await listSlots();
      if (!slots.length) {
        listEl.innerHTML = '<p class="note">В браузере пока нет сохранённых миров.</p>';
        return;
      }
      listEl.innerHTML = slots.map(s => {
        const dt = s.savedAt ? new Date(s.savedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
        return `<div class="save-slot">
          <div class="save-slot-meta"><b>${esc(s.title)}</b><small>${s.auto ? 'сохранилось само · ' : ''}${fmtSize(s.bytes)}${dt ? ` · ${dt}` : ''}</small></div>
          <div class="save-slot-acts">
            <button type="button" data-load-slot="${esc(s.id)}">Загрузить</button>
            <button type="button" data-del-slot="${esc(s.id)}" title="Удалить">×</button>
          </div>
        </div>`;
      }).join('');
    } catch (e) {
      listEl.innerHTML = '<p class="note">Не удалось прочитать сохранённые миры.</p>';
    }
  }

  function setStatus(msg) {
    const el = $('saveStatus');
    if (el) el.textContent = msg || '';
  }

  function bindPanel() {
    const saveBtn = $('saveBrowserBtn'), fileOutBtn = $('saveFileBtn');
    const fileInBtn = $('loadFileBtn'), fileInput = $('loadFileInput'), listEl = $('saveSlotsList');
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        setStatus('Сохраняю…');
        try {
          const slotId = `slot-${S.seed}-${Date.now()}`;
          const meta = await saveSlot(slotId);
          setStatus(`Сохранено в браузере (${fmtSize(meta.bytes)}).`);
          refreshPanel();
        } catch (e) {
          setStatus(e.message || 'Не удалось сохранить.');
        }
      });
    }
    if (fileOutBtn) {
      fileOutBtn.addEventListener('click', async () => {
        setStatus('Готовлю файл…');
        try {
          const rec = await buildRecord(`file-${S.seed}`);
          const info = exportFile(rec);
          setStatus(`Скачан файл (${fmtSize(info.bytes)}).`);
        } catch (e) {
          setStatus(e.message || 'Не удалось выгрузить файл.');
        }
      });
    }
    if (fileInBtn && fileInput) {
      fileInBtn.addEventListener('click', () => { fileInput.value = ''; fileInput.click(); });
      fileInput.addEventListener('change', async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        setStatus('Загружаю файл…');
        try {
          const text = await file.text();
          const parsed = parseFileText(text);
          if (!parsed.ok) { setStatus(parsed.error); return; }
          const res = restoreRecord(parsed.record);
          setStatus(res.ok ? `Загружен мир #${res.seed} (${SIM.date(res.tick, S.climate)}).` : res.error);
        } catch (e) {
          setStatus('Не удалось прочитать выбранный файл.');
        }
      });
    }
    if (listEl) {
      listEl.addEventListener('click', async e => {
        const loadBtn = e.target.closest('[data-load-slot]');
        if (loadBtn) {
          setStatus('Загружаю…');
          const rec = await loadSlot(loadBtn.dataset.loadSlot);
          if (!rec) { setStatus('Сохранение не найдено.'); return; }
          const res = restoreRecord(rec);
          setStatus(res.ok ? `Загружен мир #${res.seed} (${SIM.date(res.tick, S.climate)}).` : res.error);
          return;
        }
        const delBtn = e.target.closest('[data-del-slot]');
        if (delBtn) {
          await deleteSlot(delBtn.dataset.delSlot);
          setStatus('Сохранение удалено.');
          refreshPanel();
        }
      });
      refreshPanel();
    }
  }

  return {
    FORMAT, supported, buildRecord, saveSlot, loadSlot, listSlots, deleteSlot,
    exportFile, parseFileText, restoreRecord, refreshPanel, bindPanel, setStatus
  };
})();
