
(() => {
  'use strict';
  let C = BlokCore;
  let { SIZE, N } = C;
  const $ = id => document.getElementById(id);
  const el = {
    board: $('board'), grid: $('grid'), layer: $('layer'), pv: $('pv'), fx: $('fx'), tray: $('tray'),
    hint: $('hint'), score: $('score'), bestScore: $('bestScore'), collectedPati: $('collectedPati'), maxv: $('maxv'), bar: $('barfill'),
    over: $('over'),
    slidebar: $('slidebar'), pips: $('pips'), more: $('more'), slideFill: $('slideFill'), slideProgress: $('slideProgress'), have: $('shave'), cancel: $('slideCancel'),
    dirBtns: Array.from(document.querySelectorAll('.dirbtn')),
  };
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = false;
  const wait = ms => reduced ? Promise.resolve() : new Promise(res => setTimeout(res, ms));
  const numberFormat = new Intl.NumberFormat('tr-TR');
  const fmt = n => numberFormat.format(n);

  const P = BlokPets;
  const S = BlokSound;
  const store = {
    get(k, d) { if (Object.hasOwn(P.data.games, k)) return P.data.games[k]; try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { if (k.startsWith('blok2048.game.')) { P.data.games[k] = v; return; } try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* kayıt tutulamadı, oyun etkilenmez */ } },
  };
  const effectSamples = {
    pickup: { label: 'Bloğu tutma', detail: 'Bir bloğu tepsiden tuttuğunda hafif akçaağaç ve kalimba dokunuşu duyulur.' },
    place: { label: 'Bloğu bırakma', detail: 'Bloğu geçerli bir yere bıraktığında tok bir ceviz tahta vuruşu çalar.' },
    merge: { label: 'Birleşme', detail: 'Eşit sayılar birleştiğinde marimba ve kristal tınısı çalar. Zincirde pentatonik notalar adım adım yükselir.' },
    line: { label: 'Dolu çizgi', detail: 'Tamamlanan satır veya sütunlarda yuvarlanan marimba ve kristal arp akoru katmanlanır.' },
    slide: { label: 'Kaydırma', detail: 'Kaydırma hakkını kullandığında cilalı ahşap taşların tahta üzerinde kayma sesi duyulur.' },
    invalid: { label: 'Geçersiz hamle', detail: 'Bloğu sığmadığı bir yere bıraktığında yumuşak çift boğuk ahşap tıkırtısı uyarır.' },
    pati: { label: 'Pati kazanımı', detail: 'Patili taşlar birleşip Pati kazandırdığında kalimba ve kristal parıltısı çalar.' },
    level: { label: 'Pet yükseltme', detail: 'Bir petin seviye eğitimi tamamlandığında yükselen marimba ve çelesta akoru çalar.' },
    over: { label: 'Oyun sonu', detail: 'Oyun bittiğinde yumuşak ve sakin inen ahşap kapanış akoru duyulur.' },
  };
  const voiceDescriptions = {
    ready: 'Yeni oyunun açılışında sıcak kalimba ve marimba esintisiyle başlar.',
    begin: 'Açılış esintisinin ardından parlak Fa Majör akoru ve sevimli pet selamı gelir.',
    combo: 'Çizgi serisinin ilk adımında neşeli marimba üçlüsü ve Poyraz tınısı çalar.',
    flawless_victory: 'Çizgi serisinin ikinci adımında kristal arp şelalesi ve sıcak armoni duyulur.',
    winner: 'Çizgi serisinin üçüncü adımında veya ilk 2048 taşına ulaştığında büyük fanfar çalar.',
    game_over: 'Oyun bittiğinde dinlendirici akşam marimbası ve kalimba kapanışı çalar.',
    level_up: 'Petin seviye atladığında sevinçli pet cıvıltılı yükseltme fanfarı eşlik eder.',
    new_highscore: 'Mevcut tahta rekorunu geçtiğinde altın kristal parıltı melodisi çalar.',
  };
  let soundPreviewEpoch = 0;
  function stopSoundPreview(message = null) {
    soundPreviewEpoch++;
    S.stopPreview();
    if (message) $('soundPreviewStatus').textContent = message;
  }
  function updateSampleDescriptions() {
    $('effectSampleDescription').textContent = effectSamples[$('effectSample').value]?.detail || '';
    $('voiceSampleDescription').textContent = voiceDescriptions[$('voiceSample').value] || '';
  }
  function fillSoundCatalog() {
    const fill = (selectId, listId, entries, defaultValue) => {
      $(selectId).replaceChildren(); $(listId).replaceChildren();
      for (const [kind, sample] of Object.entries(entries)) {
        const option = document.createElement('option'); option.value = kind; option.textContent = sample.label; $(selectId).appendChild(option);
        const row = document.createElement('li'), label = document.createElement('strong'), detail = document.createElement('span');
        label.textContent = sample.label; detail.textContent = sample.detail; row.append(label, detail); $(listId).appendChild(row);
      }
      $(selectId).value = defaultValue;
    };
    fill('effectSample', 'effectCueList', effectSamples, 'merge');
    const speech = Object.fromEntries(Object.entries(S.samples()).map(([kind, label]) => [kind, { label, detail: voiceDescriptions[kind] || '' }]));
    fill('voiceSample', 'voiceCueList', speech, 'combo');
    updateSampleDescriptions();
  }
  function syncSoundUI() {
    $('soundEnabled').checked = S.enabled;
    $('effectsEnabled').checked = S.effectsEnabled;
    $('voiceEnabled').checked = S.voiceEnabled;
    $('effectsEnabled').disabled = !S.enabled;
    $('voiceEnabled').disabled = !S.enabled;
    const effectsAudible = S.enabled && S.volume > 0 && S.effectsEnabled && S.effectsVolume > 0;
    const voiceAudible = S.enabled && S.volume > 0 && S.voiceEnabled && S.voiceVolume > 0;
    for (const [id, value] of [['soundVolume', S.volume], ['effectsVolume', S.effectsVolume], ['voiceVolume', S.voiceVolume]]) {
      $(id).value = Math.round(value * 100);
      $(id + 'Value').textContent = '%' + Math.round(value * 100);
    }
    $('soundVolume').disabled = !S.enabled;
    $('effectsVolume').disabled = !S.enabled || !S.effectsEnabled;
    $('voiceVolume').disabled = !S.enabled || !S.voiceEnabled;
    $('effectPreview').disabled = !effectsAudible;
    $('voicePreview').disabled = !voiceAudible || !Object.keys(S.samples()).length;
    $('soundPreview').disabled = !effectsAudible && !voiceAudible;
    $('soundStopPreview').disabled = !effectsAudible && !voiceAudible;
    const audible = effectsAudible || voiceAudible;
    $('soundToggle').textContent = audible ? '🔊' : '🔇';
    $('soundToggle').setAttribute('aria-pressed', String(S.enabled));
    $('soundToggle').setAttribute('aria-label', S.enabled ? 'Oyun seslerini kapat' : 'Oyun seslerini aç');
  }
  $('soundEnabled').addEventListener('change', e => { if (!e.target.checked) soundPreviewEpoch++; S.setEnabled(e.target.checked); syncSoundUI(); });
  $('effectsEnabled').addEventListener('change', e => { S.setEffectsEnabled(e.target.checked); syncSoundUI(); });
  $('voiceEnabled').addEventListener('change', e => { if (!e.target.checked) soundPreviewEpoch++; S.setVoiceEnabled(e.target.checked); syncSoundUI(); });
  for (const [id, setter] of [['soundVolume', 'setVolume'], ['effectsVolume', 'setEffectsVolume'], ['voiceVolume', 'setVoiceVolume']]) {
    $(id).addEventListener('input', e => {
      const value = Number(e.target.value) / 100;
      if (!value && id !== 'effectsVolume') soundPreviewEpoch++;
      S[setter](value); syncSoundUI();
    });
  }
  $('effectSample').addEventListener('change', updateSampleDescriptions);
  $('voiceSample').addEventListener('change', updateSampleDescriptions);
  $('effectPreview').addEventListener('click', async () => {
    const epoch = ++soundPreviewEpoch, kind = $('effectSample').value;
    const played = await S.previewEffect(kind, { count: kind === 'merge' ? 3 : kind === 'line' ? 2 : 1 });
    if (epoch === soundPreviewEpoch) $('soundPreviewStatus').textContent = played ? 'Efekt örneği: ' + effectSamples[kind].label + '.' : 'Ses örneği bu cihazda başlatılamadı.';
  });
  $('voicePreview').addEventListener('click', async () => {
    stopSoundPreview();
    const epoch = soundPreviewEpoch, kind = $('voiceSample').value;
    await S.unlock();
    if (epoch !== soundPreviewEpoch) return;
    const played = await S.celebrate(kind, { preview: true });
    if (epoch === soundPreviewEpoch) $('soundPreviewStatus').textContent = played ? 'Melodi örneği: ' + S.samples()[kind] + '.' : 'Ses örneği bu cihazda başlatılamadı.';
  });
  $('soundPreview').addEventListener('click', async () => {
    const epoch = ++soundPreviewEpoch;
    const effectsPlayed = await S.previewEffect('line', { count: 2 });
    if (epoch !== soundPreviewEpoch) return;
    const voicePlayed = await S.celebrate('combo', { preview: true, delay: .12 });
    if (epoch === soundPreviewEpoch) $('soundPreviewStatus').textContent = effectsPlayed && voicePlayed ? 'Karışım örneği: dolu çizgi efekti + 1. seri kutlama melodisi.' : effectsPlayed ? 'Karışım örneği: dolu çizgi efekti.' : voicePlayed ? 'Karışım örneği: 1. seri kutlama melodisi.' : 'Ses örneği bu cihazda başlatılamadı.';
  });
  $('soundStopPreview').addEventListener('click', () => stopSoundPreview('Örnek durduruldu.'));
  $('settings').addEventListener('toggle', () => { if (!$('settings').open) stopSoundPreview(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) soundPreviewEpoch++; });
  window.addEventListener('pagehide', () => { soundPreviewEpoch++; });
  $('soundToggle').addEventListener('click', () => { soundPreviewEpoch++; S.setEnabled(!S.enabled); syncSoundUI(); });
  fillSoundCatalog();
  syncSoundUI();
  function resultSound(res, sliding = false) {
    const mergeCount = Array.isArray(res.merges) ? res.merges.length : res.merges + res.lineMerges.length;
    // Allow two preparation moves between clears. Count gameplay even when
    // speech is muted, and restart the three-step celebration after Woo.
    if (res.lines.length) {
      g.clearStreak = (g.clearStreak || 0) % 3 + 1;
      g.clearMisses = 0;
    } else {
      g.clearMisses = Math.min(3, (g.clearMisses || 0) + 1);
      if (g.clearMisses === 3) g.clearStreak = 0;
    }
    const delay = reduced ? .05 : sliding ? .20 : .15;
    const speechDelay = Math.min(.3, delay + .12);
    const beatRecord = (g.recordToBeat || 0) > 0 && g.score > g.recordToBeat && !g.bestCelebrated;
    if (beatRecord) g.bestCelebrated = true;
    if (res.lines.length) S.play('line', { count: res.lines.length, delay });
    else if (mergeCount) S.play('merge', { count: mergeCount, delay });
    if (res.over) S.celebrate('game_over', { priority: true, delay: .3 });
    else if (res.reachedGoal) S.celebrate('winner', { priority: true, delay: speechDelay });
    else {
      const tier = res.lines.length ? S.tierFor(g.clearStreak) : null;
      if (tier) S.celebrate(tier, { delay: speechDelay, priority: true });
      else if (beatRecord) S.celebrate('new_highscore', { delay: speechDelay, priority: true });
    }
    if (res.patiGained) S.play('pati', { delay: Math.min(.3, delay + .1) });
  }
  function applyMotion(value) {
    reduced = value === 'off' || (value === 'system' && motionQuery.matches);
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    store.set('blok2048.motion', value);
    syncPetAnimations();
  }
  const savedMotion = store.get('blok2048.motion', 'on');
  const motionInputs = Array.from(document.querySelectorAll('input[name="motion"]'));
  const motionValue = ['on', 'off', 'system'].includes(savedMotion) ? savedMotion : 'on';
  for (const input of motionInputs) {
    input.checked = input.value === motionValue;
    input.addEventListener('change', () => applyMotion(input.value));
  }
  applyMotion(motionValue);
  motionQuery.addEventListener('change', () => {
    if (motionInputs.find(input => input.checked).value === 'system') applyMotion('system');
  });
  const app = document.querySelector('.app');
  let screen = 'lobby';
  let hasSavedGame = false;
  function applyTheme(theme) {
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    store.set('blok2048.theme', theme);
  }
  const savedTheme = store.get('blok2048.theme', 'system');
  const themeValue = ['light', 'dark'].includes(savedTheme) ? savedTheme : 'system';
  for (const input of document.querySelectorAll('input[name="theme"]')) {
    input.checked = input.value === themeValue;
    input.addEventListener('change', () => applyTheme(input.value));
  }
  applyTheme(themeValue);
  const catalogDialog = $('blockCatalog');
  const catalogFamilies = [
    ['Tek kare', ['dot']], ['İkili çubuk', ['h2', 'v2']],
    ['İkili çapraz', ['diag-r', 'diag-l']],
    ['Üçlü çubuk', ['h3', 'v3']], ['Köşe / küçük L', ['l-a', 'l-b', 'l-c', 'l-d']],
    ['Dörtlü çubuk', ['h4', 'v4']], ['2×2 kare', ['sq2']],
    ['T şekli', ['t-a', 't-b', 't-c', 't-d']], ['Zikzak / S–Z', ['s-a', 's-b', 's-c', 's-d']],
    ['Beşli çubuk', ['h5', 'v5']], ['Beşli L', ['big-a', 'big-b', 'big-c', 'big-d']],
    ['Beşli T', ['t5-a', 't5-b', 't5-c', 't5-d']], ['Artı', ['plus5']],
    ['Altılı dikdörtgen', ['r23', 'r32']],
  ];
  function renderBlockCatalog(size) {
    const core = BlokCore.createCore(size);
    const reference = BlokShapeChances.bySize[size];
    $('blockCatalogBoard').textContent = size + '×' + size + ' TAHTASI';
    $('blockCatalogInfo').textContent = '1–' + core.MAX_PIECE_CELLS + ' karelik parçaların tüm yönleri. Bloklardaki sayılar örnektir; parçalar farklı sayılarla gelebilir.';
    const largePieceRule = core.MAX_PIECE_CELLS === 6 ? 'Bir tepside en fazla bir beş veya altı karelik parça gelir. ' : 'Bir tepside en fazla bir beş karelik parça gelir. ';
    $('blockCatalogNote').textContent = 'Yüzdeler, boş tahtada gelen parçalar içindeki yaklaşık payı gösterir. Her üçlü tepside en az bir tek veya ikili parça bulunur. ' + (size >= 6 ? largePieceRule : '') + 'Tahta dolunca yalnızca küçük bloklara geçilmez; bazı bloklar için yer açman gerekebilir. Yerleştirilebilirlik kontrolü gerçek oranları değiştirebilir.';
    const percent = count => '~%' + (count / (reference.trays * 3) * 100).toLocaleString('tr-TR', { minimumFractionDigits:1, maximumFractionDigits:1 });
    $('blockCatalogGroups').replaceChildren();
    for (const [title, names] of catalogFamilies) {
      const shapes = core.SHAPES.filter(s => names.includes(s.name) && s.cells.length <= core.MAX_PIECE_CELLS);
      if (!shapes.length) continue;
      const group = document.createElement('section'); group.className = 'catalog-group';
      const heading = document.createElement('h3'); heading.textContent = title;
      const detail = document.createElement('p'); detail.className = 'catalog-detail';
      detail.textContent = shapes[0].cells.length + ' kare · ' + shapes.length + ' farklı yön';
      const chance = document.createElement('p'); chance.className = 'catalog-chance';
      chance.textContent = 'Tüm yönler toplamı ' + percent(shapes.reduce((sum, shape) => sum + reference.counts[shape.name], 0));
      const variants = document.createElement('div'); variants.className = 'catalog-variants';
      if (shapes.some(shape => shape.w > 4 || shape.h > 4)) variants.classList.add('long');
      if (shapes.length === 1) variants.classList.add('single');
      for (const [index, shape] of shapes.entries()) {
        const figure = document.createElement('figure'); figure.className = 'catalog-variant'; figure.dataset.shape = shape.name;
        const visual = document.createElement('div'); visual.className = 'catalog-piece'; visual.setAttribute('aria-hidden', 'true');
        visual.style.gridTemplateColumns = 'repeat(' + shape.w + ', var(--catalog-tile))';
        visual.style.gridTemplateRows = 'repeat(' + shape.h + ', var(--catalog-tile))';
        const value = 2 ** shape.cells.length;
        visual.style.setProperty('--piece-color', 'var(--t' + value + ')');
        visual.style.setProperty('--piece-ink', 'var(--t' + value + 'f)');
        for (const [r, c] of shape.cells) {
          const cell = document.createElement('span'); cell.className = 'catalog-cell'; cell.textContent = value;
          cell.style.gridRow = r + 1; cell.style.gridColumn = c + 1; visual.appendChild(cell);
        }
        const caption = document.createElement('figcaption');
        caption.textContent = shape.name === 'diag-r' ? 'Sağa çapraz ↘' : shape.name === 'diag-l' ? 'Sola çapraz ↙' : shape.name === 'r23' ? '2×3 yatay' : shape.name === 'r32' ? '3×2 dikey' : shapes.length === 1 ? 'Tek yön' : shape.name.startsWith('h') ? 'Yatay' : shape.name.startsWith('v') ? 'Dikey' : 'Yön ' + (index + 1);
        const rate = document.createElement('strong'); rate.className = 'catalog-rate'; rate.textContent = percent(reference.counts[shape.name]);
        figure.setAttribute('aria-label', title + ', ' + caption.textContent + ', ' + shape.cells.length + ' kare, yaklaşık yüzde ' + (reference.counts[shape.name] / (reference.trays * 3) * 100).toFixed(1));
        caption.appendChild(rate);
        figure.append(visual, caption); variants.appendChild(figure);
      }
      group.append(heading, detail, chance, variants); $('blockCatalogGroups').appendChild(group);
    }
  }
  for (const size of [5, 6, 7, 8]) $('inspectBlocks' + size).addEventListener('click', () => {
    renderBlockCatalog(size); catalogDialog.showModal(); catalogDialog.scrollTop = 0;
  });
  $('blockCatalogClose').addEventListener('click', () => catalogDialog.close());
  catalogDialog.addEventListener('click', event => {
    const rect = catalogDialog.getBoundingClientRect();
    if (event.target === catalogDialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) catalogDialog.close();
  });
  function updateLobby() {
    $('resumeBtn').hidden = !hasSavedGame;
    $('resumeTitle').textContent = SIZE + '×' + SIZE + (g.over ? ' · Sonucu gör' : ' · Devam et');
    $('resumeInfo').textContent = fmt(g.score) + ' puan · ' + fmt(g.moves) + ' hamle';
    for (const size of [5, 6, 7, 8]) {
      const saved = size === SIZE && hasSavedGame ? g : restoreSizedGame(size);
      $('record' + size).textContent = 'Rekor: ' + fmt(loadBest(size));
      $('status' + size).textContent = saved
        ? (saved.over ? 'Sonucu gör' : 'Devam et') + ' · ' + fmt(saved.score) + ' puan'
        : 'Yeni oyun →';
      $('size' + size).dataset.saved = String(!!saved);
      $('size' + size).dataset.current = String(size === SIZE && hasSavedGame);
    }
  }
  function showScreen(next) {
    if (busy) return;
    if (next === 'game') stopSoundPreview();
    endDrag();
    cancelPending();
    swipe = null;
    closeConfirm();
    renderPetSummary();
    screen = next;
    app.dataset.screen = next;
    $('lobby').hidden = next !== 'lobby';
    $('gameScreen').hidden = next !== 'game';
    document.querySelector('.help').hidden = next !== 'lobby';
    window.scrollTo(0, 0);
    if (next === 'game') {
      $('gameTitle').textContent = SIZE + '×' + SIZE + ' · ' + C.DIFFICULTY.label;
      fitBoard();
      measure();
      renderTray(false);
      if (g.over) showOver();
      else $('gameTitle').focus({ preventScroll: true });
    } else {
      updateLobby();
      (hasSavedGame ? $('resumeBtn') : $('size8')).focus({ preventScroll: true });
    }
  }

  const SAVE_KEY = 'blok2048.game.v1';
  const sizeSaveKey = size => SAVE_KEY + '.' + size;
  function restoreSizedGame(size) {
    const restored = restoreGame(store.get(sizeSaveKey(size), null));
    return restored && restored.size === size ? restored : null;
  }
  function snapshot() {
    return { version: 6, firstSlideDone: !!g.firstSlideDone, collectedPati: g.collectedPati || 0, paws: g.paws, pet: g.pet, petRun: !!g.petRun, petScoreFraction: g.petScoreFraction || 0, petRestNotice: !!g.petRestNotice, size: SIZE, mode: g.mode, board: g.board, tray: g.tray,
      score: g.score, moves: g.moves, maxTile: g.maxTile, won: g.won, clearStreak: g.clearStreak || 0, clearMisses: g.clearMisses || 0,
      winPending: g.winPending, slides: g.slides, slideMark: g.slideMark,
      slidesEarned: g.slidesEarned, slideProgress: g.slideProgress, over: g.over };
  }
  function saveGame() {
    hasSavedGame = true;
    const data = snapshot();
    store.set(sizeSaveKey(SIZE), data);
    store.set(SAVE_KEY, data); // Önceki sürümler için son açık oyun kaydı.
    updateBest();
    P.commit();
    renderPetSummary();
  }
  function restoreGame(data) {
    const size = data && data.size !== undefined ? data.size : 8;
    if (![5, 6, 7, 8].includes(size)) return null;
    const core = BlokCore.createCore(size);
    const integer = n => Number.isSafeInteger(n) && n >= 0;
    const tile = n => integer(n) && n >= 2 && Number.isInteger(Math.log2(n));
    if (!data || (data.version !== undefined && ![1, 2, 3, 4, 5, 6].includes(data.version)) ||
        !['hard', 'soft'].includes(data.mode) ||
        !Array.isArray(data.board) || data.board.length !== core.N ||
        !data.board.every(v => v === 0 || tile(v)) ||
        !Array.isArray(data.tray) || data.tray.length !== 3 || !data.tray.some(Boolean) ||
        !integer(data.score) || !integer(data.moves) ||
        !(data.maxTile === 0 || tile(data.maxTile)) ||
        !integer(data.slides) || data.slides > 5 || // önceki sürümün 5 haklık kayıtlarını da kabul et
        !integer(data.slidesEarned) ||
        (data.slideProgress !== undefined && (!([4, 5, 6].includes(data.version) ? integer(data.slideProgress * 2) : integer(data.slideProgress)) || data.slideProgress > ([5, 6].includes(data.version) ? size : [2, 3].includes(data.version) ? 10 : 5))) ||
        !tile(data.slideMark) || data.slideMark < 32 ||
        typeof data.won !== 'boolean' ||
        (data.winPending !== undefined && typeof data.winPending !== 'boolean')) return null;
    const tray = [];
    for (const p of data.tray) {
      if (p === null) { tray.push(null); continue; }
      let shape = p && core.SHAPES.find(s => s.name === p.name);
      if (!shape || !tile(p.value)) return null;
      const marked = Number.isInteger(p.pawCell) && p.pawCell >= 0 && p.pawCell < shape.cells.length;
      const shrink = shape.cells.length > core.MAX_PIECE_CELLS || (core.MAX_PIECE_CELLS >= 5 && shape.cells.length >= 5 && tray.some(q => q && q.cells.length >= 5));
      if (shrink) shape = core.SHAPES.find(s => s.name === 'h2');
      tray.push({ ...shape, cells: shape.cells.map(cell => cell.slice()), value: p.value, pawCell: marked ? (shrink ? 0 : p.pawCell) : -1 });
    }
    if (data.tray.every(Boolean) && !tray.some(p => p && p.cells.length <= 2)) {
      const slot = tray.findIndex(Boolean), piece = tray[slot], shape = core.SHAPES.find(s => s.name === 'dot');
      tray[slot] = { ...shape, cells: shape.cells.map(cell => cell.slice()), value: piece.value, pawCell: piece.pawCell >= 0 ? 0 : -1 };
    }
    const maxTile = Math.max(data.maxTile, ...data.board);
    const restored = { size, board: data.board.slice(), tray, score: data.score,
      moves: data.moves, maxTile, mode: 'soft', slides: Math.min(data.slides, 3),
      slideMark: data.slideMark, slidesEarned: data.slidesEarned,
      slideProgress: (data.slideProgress || 0) * ([2, 3].includes(data.version) ? 0.5 : 1), // eski yüzdeyi koru
      won: data.won || maxTile >= core.GOAL,
      winPending: false,
      rng: Math.random, tune: { ...core.DEFAULT_TUNING } };
    if (data.pet && P.catalog[data.pet.id] && Number.isInteger(data.pet.level) && data.pet.level >= 1 && data.pet.level <= 10) restored.pet = { ...data.pet };
    restored.petRun = !!data.petRun;
    restored.firstSlideDone = data.version === 6 ? data.firstSlideDone !== false : data.slidesEarned > (restored.pet?.id === 'fox' ? 1 : 0);
    restored.collectedPati = integer(data.collectedPati) ? data.collectedPati : 0;
    restored.clearStreak = integer(data.clearStreak) ? Math.min(3, data.clearStreak) : 0;
    restored.clearMisses = integer(data.clearMisses) ? Math.min(3, data.clearMisses) : 0;
    if (restored.clearMisses === 3) restored.clearStreak = 0;
    restored.paws = restored.board.map((v,i) => !!(v && Array.isArray(data.paws) && data.paws[i] === true));
    restored.petScoreFraction = Number.isFinite(data.petScoreFraction) ? data.petScoreFraction : 0;
    restored.petRestNotice = !!data.petRestNotice;
    const priorProgress = restored.slideProgress;
    P.tune(restored);
    // An earlier first reward also applies to existing runs. Carry excess
    // completed trays forward instead of losing them when pet tuning clamps.
    if (!restored.firstSlideDone && priorProgress >= core.slideTarget(restored) && restored.slides < restored.tune.slideCap) {
      const firstTarget = core.slideTarget(restored);
      restored.firstSlideDone = true;
      restored.slides++; restored.slidesEarned++;
      restored.slideProgress = Math.min(priorProgress - firstTarget, restored.tune.slideTrayTarget);
    }
    // Keep already charged rewards from older five-tray saves ready after migration.
    const oldTarget = P.active(restored) && restored.pet.id === 'fox' && restored.pet.level >= 10 ? 4 : 5;
    if (![5, 6].includes(data.version) && restored.slideProgress >= oldTarget) restored.slideProgress = restored.tune.slideTrayTarget;
    // Eski ya da yarım kalmış bir kayıtta hazır hak varsa depoya aktar.
    if (restored.slideProgress === core.slideTarget(restored) && restored.slides < restored.tune.slideCap) {
      restored.firstSlideDone = true;
      restored.slides++; restored.slidesEarned++; restored.slideProgress = 0;
    }
    restored.over = core.computeOver(restored);
    return restored;
  }

  const IDLE = 'Bir parçayı tahtaya sürükle.';
  const IDLE_SLIDE = 'Bir parçayı sürükle ya da kaydırma hakkını kullan.';
  const STUCK = 'Hiçbir parça sığmıyor. Kaydırma hakkıyla yer aç.';
  const idleHint = () => (g && g.slides > 0 ? IDLE_SLIDE : IDLE);

  let g = null;
  let busy = false;
  let drag = null;
  let M = null;
  let shownScore = 0;
  let confirmFn = null;
  let pending = null; // önizlemesi gösterilen kaydırma yönü
  let swipe = null;
  let best = 0;
  function loadBest(size) {
    const keys = size === 8 ? ['blok2048.best.8', 'blok2048.best', 'blok2048.best.hard', 'blok2048.best.soft'] : ['blok2048.best.' + size];
    keys.push('blok2048.petBest.' + size);
    return Math.max(0, ...keys.map(key => store.get(key, 0)).filter(v => Number.isSafeInteger(v) && v >= 0));
  }
  function configureBoard(size) {
    C = BlokCore.createCore(size);
    ({ SIZE, N } = C);
    tiles = new Array(N).fill(null);
    el.layer.replaceChildren();
    el.grid.replaceChildren();
    el.board.style.setProperty('--size', SIZE);
    for (let i = 0; i < N; i++) {
      const cell = document.createElement('div'); cell.className = 'cell'; el.grid.appendChild(cell);
    }
    best = loadBest(size);
    for (const button of sizeButtons) button.dataset.current = String(Number(button.dataset.size) === size);
  }
  const sizeButtons = Array.from(document.querySelectorAll('.size-btn'));
  let tiles = new Array(N).fill(null);

  // Görsel efektler oyun durumundan bağımsızdır; azaltılmış harekette üretilmez.
  const effects = new Set();
  let denseAnimation = false;
  const activePulses = new Set();
  function effectNode(cls, lifetime = 650, parent = el.fx) {
    const node = document.createElement('div');
    node.className = cls;
    node.setAttribute('aria-hidden', 'true');
    parent.appendChild(node);
    effects.add(node);
    setTimeout(() => { node.remove(); effects.delete(node); }, lifetime);
    return node;
  }
  function effectPos(node, i) {
    const c = i % SIZE, r = Math.floor(i / SIZE);
    node.style.left = 'calc(' + c + ' * (var(--tile) + var(--gap)) + var(--tile) / 2)';
    node.style.top = 'calc(' + r + ' * (var(--tile) + var(--gap)) + var(--tile) / 2)';
  }
  function burst(i, gold = false) {
    if (reduced || effects.size >= (denseAnimation ? 8 : 20)) return;
    const ring = effectNode('fx-ring');
    effectPos(ring, i);
    if (gold) ring.style.borderColor = 'var(--gold-hi)';
    if (denseAnimation) return;
    for (let k = 0; k < 4; k++) {
      const dot = effectNode('fx-dot');
      effectPos(dot, i);
      const a = k * Math.PI / 2;
      dot.style.setProperty('--dx', Math.cos(a) * 32 + 'px');
      dot.style.setProperty('--dy', Math.sin(a) * 32 + 'px');
      dot.style.setProperty('--spark', gold ? 'var(--gold-hi)' : (k % 2 ? 'var(--mint)' : 'var(--accent)'));
    }
  }
  function lineEffects(res) {
    if (reduced) return;
    for (const ln of res.lines) {
      if (effects.size >= (denseAnimation ? 4 : 8)) break;
      const sweep = effectNode('fx-line ' + ln.kind);
      const offset = 'calc(' + ln.index + ' * (var(--tile) + var(--gap)))';
      if (ln.kind === 'row') {
        sweep.style.left = '0'; sweep.style.top = offset;
        sweep.style.width = '100%'; sweep.style.height = 'var(--tile)';
      } else {
        sweep.style.top = '0'; sweep.style.left = offset;
        sweep.style.height = '100%'; sweep.style.width = 'var(--tile)';
      }
    }
  }
  function combo(text) {
    if (reduced || effects.size >= 48) return;
    effectNode('combo', 1100).textContent = text;
  }
  function celebrate() {
    if (reduced) return;
    for (let k = 0; k < 28; k++) {
      if (effects.size >= 48) break;
      const confetti = effectNode('confetti', 2000, el.board);
      confetti.style.left = (5 + k * 90 / 27) + '%';
      confetti.style.animationDelay = (k % 7) * 45 + 'ms';
      confetti.style.setProperty('--dx', ((k % 5) - 2) * 22 + 'px');
      confetti.style.setProperty('--rot', (k % 2 ? 480 : -360) + 'deg');
      confetti.style.setProperty('--spark', ['var(--mint)', 'var(--gold-hi)', 'var(--accent)', 'var(--t128)'][k % 4]);
    }
  }

  // ---------- taş elemanları ----------
  function paintTile(t, v) {
    t._v = v;
    const face = t._face || t;
    face.dataset.v = v <= 2048 ? String(v) : 'big';
    face.dataset.d = String(Math.min(6, String(v).length));
    face.firstChild.textContent = v;
  }
  function makeTile(v) {
    const t = document.createElement('div');
    t.className = 'tile';
    t.appendChild(document.createElement('span'));
    paintTile(t, v);
    return t;
  }
  function setPos(t, i) {
    if (t._index === i) return;
    t._index = i;
    // Do not mutate inherited custom properties on every move: that restyles the face and text.
    t.style.transform = 'translate3d(calc(' + (i % SIZE) + ' * (100% + var(--gap))), calc(' + Math.floor(i / SIZE) + ' * (100% + var(--gap))), 0)';
  }
  function addTile(i, v, anim) {
    removeTile(i);
    // The outer layer only moves; the inner face owns appearance and the merge pulse.
    const t = document.createElement('div');
    t.className = 'bt';
    t._face = makeTile(v);
    t._face.classList.toggle('paw-tile', !!g.paws?.[i]);
    t._v = v;
    t.appendChild(t._face);
    if (anim) t.classList.add(anim);
    setPos(t, i);
    el.layer.appendChild(t);
    tiles[i] = t;
    return t;
  }
  function removeTile(i) {
    const t = tiles[i];
    if (t) { t.remove(); tiles[i] = null; }
  }
  function bump(t) {
    if (reduced) return;
    t.style.animationDelay = '0ms';
    t.classList.remove('bump', 'pop', 'flash', 'keep');
    if (t._bump) t._bump.cancel();
    // A dense move can merge 32 tiles at once. Keep the travel animation for all
    // tiles, but do not create 32 additional scaling layers at the same instant.
    if (activePulses.size >= (denseAnimation ? 4 : 8)) return;
    t._bump = t._face.animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.35 },
      { transform: 'scale(.98)', offset: 0.7 }, { transform: 'scale(1)' },
    ], { duration: 240, easing: 'ease-out' });
    const pulse = t._bump;
    activePulses.add(pulse);
    pulse.finished.then(() => activePulses.delete(pulse), () => activePulses.delete(pulse));
  }
  function moveTile(t, index, duration) {
    if (!t || t._index === index) return Promise.resolve();
    const from = t.style.transform;
    setPos(t, index);
    // Wait for the actual compositor animation, not a timer that can outrun a busy frame.
    const animation = t.animate([{transform:from}, {transform:t.style.transform}], {
      duration, easing:'cubic-bezier(.22,.8,.35,1)',
    });
    return animation.finished.catch(() => {});
  }
  function syncTiles() {
    for (let i = 0; i < N; i++) {
      const v = g.board[i];
      if (!v) removeTile(i);
      else if (!tiles[i]) addTile(i, v);
      else {
        tiles[i].classList.remove('flash', 'keep', 'out');
        tiles[i].style.animationDelay = '0ms';
        if (tiles[i]._v !== v) paintTile(tiles[i], v);
        setPos(tiles[i], i);
      }
      if (tiles[i]) tiles[i]._face.classList.toggle('paw-tile', !!g.paws?.[i]);
    }
  }

  function floatText(i, text, cls) {
    if (reduced || denseAnimation || effects.size >= 24) return;
    const d = effectNode('float' + (cls ? ' ' + cls : ''), 1100);
    d.textContent = text;
    d.style.left = (((i % SIZE) + 0.5) / SIZE * 100) + '%';
    d.style.top = ((Math.floor(i / SIZE) + 0.5) / SIZE * 100) + '%';
  }

  // ---------- parça görünümü ----------
  function pieceView(p, mc, mg) {
    const v = document.createElement('div');
    v.className = 'piece';
    v.style.setProperty('--w', p.w);
    v.style.setProperty('--h', p.h);
    v.style.setProperty('--mc', mc + 'px');
    v.style.setProperty('--mg', mg + 'px');
    for (const [cellIndex, [r, c]] of p.cells.entries()) {
      const t = makeTile(p.value);
      t.classList.toggle('paw-tile', p.pawCell === cellIndex);
      t.style.gridArea = (r + 1) + ' / ' + (c + 1);
      v.appendChild(t);
    }
    return v;
  }

  function renderTray(fresh) {
    const gapPx = 10;
    const slotW = (el.tray.clientWidth - gapPx * 2) / 3;
    const boardCell = M ? M.cell : 36;
    const mc = Math.max(10, Math.min(18, Math.round(boardCell * 0.58), Math.floor((slotW - 18 - 6) / 4)));
    el.tray.style.setProperty('--mc', mc + 'px');
    el.tray.replaceChildren();
    g.tray.forEach((p, slot) => {
      const s = document.createElement('div');
      s.className = 'slot' + (p ? '' : ' empty');
      s.dataset.slot = String(slot);
      if (p) {
        if (!C.fits(g.board, p)) s.classList.add('stuck');
        if (fresh) s.classList.add('fresh');
        s.appendChild(pieceView(p, mc, 2));
        s.addEventListener('pointerdown', onDown);
        s.addEventListener('pointermove', onMove);
        s.addEventListener('pointerup', onUp);
        s.addEventListener('pointercancel', onCancel);
      }
      el.tray.appendChild(s);
    });
  }

  // ---------- ölçü ----------
  function fitBoard() {
    if (screen !== 'game') return;
    const game = $('gameScreen');
    const style = getComputedStyle(game);
    const body = getComputedStyle(document.body);
    const occupied = Array.from(game.children).filter(node => node !== el.board && !node.hidden)
      .reduce((sum, node) => sum + node.getBoundingClientRect().height, 0);
    const safe = parseFloat(body.paddingTop) + parseFloat(body.paddingBottom);
    game.style.setProperty('--board-space', Math.max(140, window.innerHeight - occupied - (Array.from(game.children).filter(n => !n.hidden).length - 1) * parseFloat(style.rowGap) - 16 - safe - 4) + 'px');
  }
  window.addEventListener('resize', () => {
    if (screen === 'game') { endDrag(); fitBoard(); measure(); renderTray(false); }
  });
  function measure() {
    const cells = el.grid.children;
    const a = cells[0].getBoundingClientRect();
    const b = cells[1].getBoundingClientRect();
    M = { x0: a.left, y0: a.top, cell: a.width, pitch: b.left - a.left, gap: b.left - a.right };
  }

  // ---------- sürükle bırak ----------
  function findTarget(p, fr, fc) {
    const r0 = Math.round(fr), c0 = Math.round(fc);
    let best = null, bd = Infinity;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (!C.canPlace(g.board, p, r, c)) continue;
        const d = Math.hypot(r - fr, c - fc);
        if (d < bd) { bd = d; best = { r, c }; }
      }
    }
    return bd <= 1.0 ? best : null;
  }

  function onDown(e) {
    if (busy || g.over || g.winPending || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (pending) cancelPending();
    const slotEl = e.currentTarget;
    const slot = Number(slotEl.dataset.slot);
    const p = g.tray[slot];
    if (!p) return;
    e.preventDefault();
    S.play('pickup');
    measure();
    const ghost = pieceView(p, M.cell, M.gap);
    ghost.classList.add('ghost');
    drag = { slot, p, ghost, id: e.pointerId, target: null, touch: e.pointerType !== 'mouse', slotEl, key: '', frame: null, point: null };
    // Position before attaching: layout reads must never expose a ghost at (0, 0).
    moveGhost(e);
    document.body.appendChild(ghost);
    slotEl.classList.add('lifted');
    try { slotEl.setPointerCapture(e.pointerId); } catch (err) { /* yakalama desteklenmiyor */ }
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.point = { clientX: e.clientX, clientY: e.clientY };
    if (drag.frame !== null) return;
    drag.frame = requestAnimationFrame(() => {
      drag.frame = null;
      moveGhost(drag.point);
    });
  }
  function moveGhost(e) {
    // Geometry is measured on pickup; resizing cancels the drag.
    const p = drag.p;
    const w = p.w * M.pitch - M.gap;
    const h = p.h * M.pitch - M.gap;
    const lift = drag.touch ? M.cell * 1.7 : M.cell * 0.5;
    const gx = e.clientX - w / 2;
    const gy = e.clientY - h / 2 - lift;
    drag.ghost.style.transform = 'translate3d(' + gx + 'px, ' + gy + 'px, 0)';
    const t = findTarget(p, (gy - M.y0) / M.pitch, (gx - M.x0) / M.pitch);
    const key = t ? t.r + ',' + t.c : '';
    if (key !== drag.key) {
      drag.key = key;
      drag.target = t;
      renderPreview();
    }
  }
  function endDrag() {
    const d = drag;
    drag = null;
    if (!d) return null;
    if (d.frame !== null) cancelAnimationFrame(d.frame);
    d.ghost.remove();
    d.slotEl.classList.remove('lifted');
    el.pv.replaceChildren();
    return d;
  }
  function onCancel(e) {
    if (!drag || e.pointerId !== drag.id) return;
    endDrag();
    setHint(idleHint());
  }
  async function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    // A release can arrive before the queued frame; use the final pointer position.
    moveGhost(e);
    const d = endDrag();
    if (d.target) await play(d.slot, d.target.r, d.target.c, d.p);
    else { S.play('invalid'); setHint('Parça oraya sığmıyor. Başka bir yere bırak.'); }
  }

  function pvMark(i, cls, extra) {
    const d = document.createElement('div');
    d.className = 'pvm ' + cls;
    setPos(d, i);
    if (extra) d.appendChild(extra);
    el.pv.appendChild(d);
    return d;
  }
  function renderPreview() {
    el.pv.replaceChildren();
    if (!drag.target) { setHint('Parça oraya sığmıyor. Başka bir yere bırak.'); return; }
    const { r, c } = drag.target;
    const res = C.resolve(g.board, drag.p, r, c, g.mode);
    for (const m of res.merges) {
      pvMark(m.gone, 'mergefrom');
      if (res.board[m.at] === m.value) {
        const b = document.createElement('span');
        b.className = 'badge';
        b.textContent = m.value;
        pvMark(m.at, 'merge', b);
      }
    }
    for (const i of res.placed) {
      if (res.board[i] === 0) continue;
      const t = makeTile(res.board[i]);
      t.classList.add('pvm', 'place');
      setPos(t, i);
      el.pv.appendChild(t);
    }
    setHint('Bu hamle +' + fmt(res.gained.total) + ' puan' + noteBits(res) + '.');
  }

  function noteBits(res) {
    const bits = [];
    if (res.merges.length === 1) bits.push('1 birleşme');
    else if (res.merges.length > 1) bits.push('zincir ×' + res.merges.length);
    if (res.lines.length) bits.push(res.lines.length + ' dolu çizgide birleşme');
    return bits.length ? ': ' + bits.join(', ') : '';
  }
  function setHint(t) { el.hint.textContent = t; }

  async function paintMergeResults(items) {
    // Changing 32 textured faces in one frame can stall Android rasterization.
    // Spread only dense result updates across frames; all tile travel stays animated.
    for (let offset = 0; offset < items.length; offset += 8) {
      if (items.length > 8 && !document.hidden) await new Promise(requestAnimationFrame);
      for (const { m, gone, at } of items.slice(offset, offset + 8)) {
        if (gone) gone.remove();
        if (at) { paintTile(at, m.value); bump(at); burst(m.at, m.kind === 'line' || m.value >= 64); }
        floatText(m.at, '+' + fmt(m.points), m.kind === 'line' ? 'gold' : '');
      }
    }
  }

  async function animateMerges(merges) {
    // Disjoint merges can share a frame. Dependent chain steps retain their order.
    const batches = [];
    const lastLevel = new Array(N).fill(-1);
    for (const m of merges) {
      const level = Math.max(lastLevel[m.gone], lastLevel[m.at]) + 1;
      (batches[level] ||= []).push(m);
      lastLevel[m.gone] = lastLevel[m.at] = level;
    }
    const travelMs = Math.min(160, 720 / Math.max(1, batches.length));
    const settleMs = Math.min(40, 120 / Math.max(1, batches.length));
    for (const group of batches) {
      const moving = group.map(m => {
        const gone = tiles[m.gone], at = tiles[m.at];
        if (gone) {
          tiles[m.gone] = null;
          gone.style.zIndex = '3';
          gone.classList.remove('pop', 'bump');
        }
        return { m, gone, at, finished:moveTile(gone, m.at, travelMs) };
      });
      await Promise.all(moving.map(item => item.finished));
      await paintMergeResults(moving);
      await wait(settleMs);
    }
  }

  // ---------- hamle ve animasyon ----------
  async function play(slot, r, c, piece) {
    if (busy || g.winPending) return;
    busy = true;
    P.tune(g);
    const pawCell = g.tray[slot]?.pawCell ?? -1;
    const res = C.applyMove(g, slot, r, c);
    if (res) P.reward(g, res, true, pawCell);
    if (!res) { busy = false; return; }
    S.play('place');
    resultSound(res);
    denseAnimation = res.merges.length > 8;
    el.board.classList.toggle('animating', !reduced);
    saveGame();
    syncSlideUI();

    const slotEl = el.tray.children[slot];
    if (slotEl) { slotEl.className = 'slot empty'; slotEl.replaceChildren(); }

    if (reduced) {
      syncTiles();
    } else {
      res.placed.forEach((i, k) => {
        const t = addTile(i, piece.value, 'pop');
        if (!reduced) t.style.animationDelay = Math.min(k * 18, 90) + 'ms';
      });
      await wait(150);

      if (res.lines.length) lineEffects(res);
      await animateMerges(res.merges);
    }

    if (window.__BLOK_TEST) {
      const dom = tiles.map(t => (t ? t._v : 0));
      if (dom.some((v, i) => v !== g.board[i])) window.__BLOK_TEST.mismatches = (window.__BLOK_TEST.mismatches || 0) + 1;
    }
    syncTiles();
    if (res.lines.length > 1) combo(res.lines.length + ' çizgi birden!');
    else if (res.merges.length >= 2) combo('Zincir ×' + res.merges.length);
    setScore(g.score);
    updateBest();
    updateGoal();
    setHint('+' + fmt(res.gained.total) + ' puan' + noteBits(res) + '.' + earnedNote(res));
    renderTray(res.refilled);

    if (res.over) { showOver(); S.play('over', { delay: .3 }); }
    busy = false;
    el.board.classList.remove('animating');
    syncSlideUI(res.slideEarned.length > 0);
    if (!res.over && stuck()) setHint(STUCK);
  }

  // ---------- kaydırma hakkı ----------
  const DIR_TEXT = { left: 'Sola', right: 'Sağa', up: 'Yukarı', down: 'Aşağı' };

  const stuck = () => g.slides > 0 && !g.tray.some(p => p && C.fits(g.board, p));

  function earnedNote(res) {
    const patiNote = res.patiGained ? ' 🐾 +' + res.patiGained + ' Pati!' : '';
    for (const award of res.pawAwards || []) floatText(award.at, '🐾 +' + award.count, 'paw-reward');
    return patiNote + slideEarnedNote(res);
  }
  function slideEarnedNote(res) {
    if (res.slideEarned && res.slideEarned.length) return res.refilled ? ' ' + (res.slideTrayTarget || C.slideTarget(g)) + ' tepsi tamamlandı: 1 kaydırma hakkı kazandın.' : ' Bekleyen kaydırma hakkı depoya eklendi.';
    if (res.refilled && g.slideProgress === C.slideTarget(g)) return ' Kaydırma hakkı hazır; depo dolu. Bir hak kullanınca eklenecek.';
    if (res.refilled) return ' Kaydırma göstergesi %' + Math.round(g.slideProgress * 100 / C.slideTarget(g)) + '.';
    return '';
  }

  function slideBits(s, past) {
    const bits = [];
    const count = s.merges + s.lineMerges.length;
    if (count) bits.push(count + ' birleşme');
    if (s.lines.length) bits.push(s.lines.length + ' dolu çizgide birleşme');
    return bits.length ? ', ' + bits.join(', ') : '';
  }

  function syncSlideUI(earned) {
    for (const id of ['newBtn', 'lobbyBtn', 'resumeBtn', 'confirmYes', 'againBtn']) $(id).disabled = busy;
    for (const button of sizeButtons) button.disabled = busy;
    const count = Math.max(g.tune.slideCap, g.slides);
    while (el.pips.children.length < count) el.pips.appendChild(document.createElement('i'));
    while (el.pips.children.length > count) el.pips.lastChild.remove();
    renderPetSummary();
    if (!busy && g.petRestNotice && !$('petRestDialog').open) {
      $('petRestDialog').showModal();
      syncPetAnimations();
    }
    const pips = el.pips.children;
    for (let i = 0; i < pips.length; i++) pips[i].className = i < g.slides ? (earned && i === g.slides - 1 ? 'on new' : 'on') : '';
    const percent = Math.round(g.slideProgress * 100 / C.slideTarget(g));
    const ready = percent === 100;
    el.more.textContent = ready ? 'Hazır' : '%' + percent;
    el.more.hidden = false;
    el.more.title = ready ? '1 hak bekliyor; depoda yer açınca eklenecek' : C.slideTarget(g) + ' tepside 1 hak';
    el.slideFill.style.transform = 'scaleX(' + percent / 100 + ')';
    el.slideProgress.setAttribute('aria-valuenow', String(percent));
    el.slideProgress.setAttribute('aria-valuetext', ready ? '1 kaydırma hakkı hazır, depoda bekliyor' : '%' + percent + ', ' + g.slideProgress + ' / ' + C.slideTarget(g) + ' tepsi');
    el.slideProgress.classList.toggle('charged', ready);
    el.pips.setAttribute('aria-label', g.slides + ' kaydırma hakkın var, depo sınırı ' + g.tune.slideCap);
    const can = g.slides > 0 && !busy && !g.over && !g.winPending;
    for (const b of el.dirBtns) {
      b.disabled = !can;
      b.setAttribute('aria-pressed', String(can && pending === b.dataset.dir));
    }
    el.have.hidden = !!pending;
    el.cancel.hidden = !pending;
    el.slidebar.classList.toggle('ready', can);
  }

  function renderSlidePreview(s) {
    el.pv.replaceChildren();
    const mergedAt = new Set();
    for (const m of s.moves) if (m.merged) mergedAt.add(m.to);
    for (const m of s.lineMerges) mergedAt.add(m.at);
    for (let i = 0; i < N; i++) {
      const v = s.board[i];
      if (!v) continue;
      const t = makeTile(v);
      t.classList.add('pvm', 'fin');
      if (mergedAt.has(i)) t.classList.add('merge');
      setPos(t, i);
      el.pv.appendChild(t);
    }
    el.board.classList.add('previewing');
  }

  function cancelPending() {
    if (!pending) return;
    pending = null;
    el.pv.replaceChildren();
    el.board.classList.remove('previewing');
    syncSlideUI();
    setHint(stuck() ? STUCK : idleHint());
  }

  // Aynı yöne ikinci kez basış (ya da ikinci kaydırma) hamleyi uygular
  function selectDir(dir) {
    if (!g || busy || drag || g.over || g.winPending) return;
    if (g.slides <= 0) { setHint('Kaydırma hakkın yok. Oynadıkça kazanırsın.'); return; }
    if (pending === dir) { playSlide(dir); return; }
    const s = C.slide(g.board, dir, g.mode);
    if (!s.changed) {
      if (pending) cancelPending();
      setHint(DIR_TEXT[dir] + ' kaydırınca tahta değişmez.');
      return;
    }
    pending = dir;
    renderSlidePreview(s);
    syncSlideUI();
    setHint(DIR_TEXT[dir] + ': ' + (s.gained.total ? '+' + fmt(s.gained.total) + ' puan' : 'puan yok') + slideBits(s, false) + '. Uygulamak için aynı yöne tekrar bas.');
  }

  async function playSlide(dir) {
    if (!g || busy || drag || g.winPending) return;
    P.tune(g);
    const res = C.applySlide(g, dir);
    if (res) P.reward(g, res, false);
    if (!res) return;
    S.play('slide');
    resultSound(res, true);
    denseAnimation = res.merges + res.lineMerges.length > 8;
    el.board.classList.toggle('animating', !reduced);
    saveGame();
    busy = true;
    pending = null;
    el.pv.replaceChildren();
    el.board.classList.remove('previewing');
    syncSlideUI();

    if (reduced) {
      syncTiles();
    } else {
      // Taşlar yeni yerine kayar, birleşenler üst üste biner
      const next = new Array(N).fill(null);
      const gone = [];
      for (const m of res.moves) {
        next[m.to] = tiles[m.from[0]];
        if (m.from.length === 2) gone.push({ t: tiles[m.from[1]], to: m.to });
      }
      el.layer.classList.add('sliding');
      const movement = res.moves.map(m => moveTile(next[m.to], m.to, 200));
      for (const o of gone) if (o.t) {
        o.t.style.zIndex = '1'; movement.push(moveTile(o.t, o.to, 200));
      }
      await Promise.all(movement);
      await paintMergeResults(res.moves.filter(m => m.merged && next[m.to]).map(m => ({
        m:{at:m.to, value:m.value, points:m.value, kind:'slide'}, at:next[m.to],
      })));
      for (const o of gone) if (o.t) o.t.remove();
      tiles.fill(null);
      for (let i = 0; i < N; i++) tiles[i] = next[i];
      el.layer.classList.remove('sliding');
      if (res.merges) await wait(170);

      if (res.lines.length) lineEffects(res);
      await animateMerges(res.lineMerges);
    }

    if (window.__BLOK_TEST) {
      const dom = tiles.map(t => (t ? t._v : 0));
      if (dom.some((v, i) => v !== g.board[i])) window.__BLOK_TEST.mismatches = (window.__BLOK_TEST.mismatches || 0) + 1;
    }
    syncTiles();
    if (res.lines.length > 1) combo(res.lines.length + ' çizgi birden!');
    else if (res.merges >= 2) combo(res.merges + ' birleşme!');
    setScore(g.score);
    updateBest();
    updateGoal();
    setHint(DIR_TEXT[dir] + ' kaydırdın: ' + (res.gained.total ? '+' + fmt(res.gained.total) + ' puan' : 'puan yok') + slideBits(res, true) + '.' + earnedNote(res));
    renderTray(false);

    if (res.over) { showOver(); S.play('over', { delay: .3 }); }
    busy = false;
    el.board.classList.remove('animating');
    syncSlideUI(res.slideEarned.length > 0);
    if (!res.over && stuck()) setHint(STUCK);
  }

  for (const b of el.dirBtns) b.addEventListener('click', () => selectDir(b.dataset.dir));
  el.cancel.addEventListener('click', cancelPending);

  document.addEventListener('keydown', e => {
    if (screen !== 'game' || !g || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    if (map[e.key]) {
      if (g.slides <= 0 || g.over) return; // hakkın yokken oklar sayfayı kaydırmaya devam etsin
      e.preventDefault();
      selectDir(map[e.key]);
    } else if (e.key === 'Escape') cancelPending();
  });

  // Tahta üzerinde kaydırma hareketi (parmak ya da fare)
  el.board.addEventListener('pointerdown', e => {
    if (e.target.closest('.overlay') || drag || busy) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  window.addEventListener('pointerup', e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.hypot(dx, dy) < 30 || !g || busy || drag || g.over) return;
    selectDir(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  });
  window.addEventListener('pointercancel', () => { swipe = null; });

  // ---------- skor, hedef, katmanlar ----------
  function setScore(to) {
    const from = shownScore;
    shownScore = to;
    if (to > from && !reduced) {
      const card = el.score.parentElement;
      if (card._scoreAnimation) card._scoreAnimation.cancel();
      card._scoreAnimation = el.score.animate(
        [{transform:'scale(1)'}, {transform:'scale(1.06)'}, {transform:'scale(1)'}],
        {duration:300, easing:'ease-out'}
      );
    }
    el.score.textContent = fmt(to);
  }
  function updateBest() {
    best = Math.max(loadBest(SIZE), g.score);
    el.bestScore.textContent = fmt(best);
    store.set('blok2048.best.' + SIZE, best);
    if (SIZE === 8) store.set('blok2048.best', best);
    el.collectedPati.textContent = fmt(g.collectedPati || 0);
  }
  function updateGoal() {
    el.maxv.textContent = g.maxTile ? fmt(g.maxTile) : '0';
    const frac = g.maxTile >= 2 ? Math.min(1, (Math.log2(g.maxTile) - 1) / 10) : 0;
    el.bar.style.transform = 'scaleX(' + frac + ')';
  }
  function showOver() {
    $('overText').textContent = 'Hiçbir parça sığmıyor. Skor ' + fmt(g.score) + ', en büyük taş ' + fmt(g.maxTile) + '.';
    el.over.hidden = false;
    $('againBtn').focus({ preventScroll: true });
  }

  // ---------- yeni oyun ----------
  function askConfirm(msg, label, fn) {
    $('confirmMsg').textContent = msg;
    $('confirmYes').textContent = label;
    confirmFn = fn;
    $('confirm').hidden = false;
    $('confirmYes').focus({ preventScroll: true });
  }
  function closeConfirm() { $('confirm').hidden = true; confirmFn = null; }

  function renderAll() {
    for (const effect of effects) effect.remove();
    effects.clear();
    for (let i = 0; i < N; i++) removeTile(i);
    el.fx.replaceChildren();
    el.pv.replaceChildren();
    for (let i = 0; i < N; i++) if (g.board[i]) addTile(i, g.board[i]);
    el.over.hidden = true;
    pending = null;
    el.board.classList.remove('previewing');
    shownScore = g.score;
    el.score.textContent = fmt(g.score);
    updateBest();
    updateGoal();
    measure();
    renderTray(false);
    syncSlideUI();
    setHint(g.over ? 'Oyun bitti.' : (stuck() ? STUCK : idleHint()));
  }
  function startGame(size = SIZE) {
    if (busy) return;
    endDrag();
    swipe = null;
    closeConfirm();
    configureBoard(size);
    g = C.newGame({ start: 4 });
    g.clearStreak = 0;
    g.clearMisses = 0;
    g.recordToBeat = loadBest(size);
    g.bestCelebrated = false;
    P.attach(g);
    store.set('blok2048.size', size);
    busy = false;
    drag = null;
    saveGame();
    renderAll();
    showScreen('game');
    S.celebrate('start', { priority: true });
  }
  function wantNewGame() {
    if (busy) return;
    if (g.moves === 0 || g.over) { startGame(); return; }
    askConfirm(SIZE + '×' + SIZE + ' kaydı sıfırlanır. Yeni oyun başlasın mı?', 'Yeni oyun', () => startGame());
  }

  function openBoard(size) {
    if (busy) return;
    if (size === SIZE && hasSavedGame) { showScreen('game'); return; }
    if (hasSavedGame) saveGame();
    const restored = restoreSizedGame(size);
    if (!restored) { startGame(size); return; }
    endDrag();
    swipe = null;
    closeConfirm();
    configureBoard(size);
    g = restored;
    store.set('blok2048.size', size);
    saveGame();
    renderAll();
    showScreen('game');
  }

  for (const button of sizeButtons) button.addEventListener('click', () => {
    const size = Number(button.dataset.size);
    openBoard(size);
  });

  $('newBtn').addEventListener('click', () => wantNewGame());
  $('lobbyBtn').addEventListener('click', () => showScreen('lobby'));
  $('resumeBtn').addEventListener('click', () => showScreen('game'));
  $('confirmYes').addEventListener('click', () => { const f = confirmFn; closeConfirm(); if (f) f(); });
  $('confirmNo').addEventListener('click', closeConfirm);
  $('againBtn').addEventListener('click', () => startGame());


  const petPresentation = {
    fox: { artwork: 'assets/pets/poyraz-idle-v7.webp', sleepingArtwork: 'assets/pets/poyraz-sleep-v7.webp', sheets: {}, rig: 'fox', shadow: 104, shadowX: 186, aura: '255, 174, 96', motes: ['#ffd27a', '#ff9b54', '#ffe7b3'], action: 'run', role: 'Hızlı başlangıç', flavor: 'İlk hamleden itibaren yanında.' },
    owl: { artwork: 'assets/pets/bilge-idle-v7.webp', sleepingArtwork: 'assets/pets/bilge-sleep-v7.webp', sheets: {}, rig: 'owl', shadow: 82, shadowX: 190, aura: '165, 198, 255', motes: ['#bce0ff', '#a8d5ba', '#f5e7a0'], action: 'fly', role: 'Akıllı hamleler', flavor: 'Her birleşmede biraz daha fazlası.' },
    squirrel: { artwork: 'assets/pets/findik-idle-v7.webp', sleepingArtwork: 'assets/pets/findik-sleep-v7.webp', sheets: {}, rig: 'squirrel', shadow: 96, shadowX: 202, aura: '245, 196, 118', motes: ['#f8cf76', '#e69f5c', '#c8e08a'], action: 'play', role: 'Şanslı keşifler', flavor: 'Küçük patiler, tatlı sürprizler.' }
  };

  // ---- Pet motion: unified articulated 2.5D IK/FK rig for Poyraz, Bilge & Fındık. ----
  const PET_FRAME = 384, PET_GRID = 6, PET_GROUND = 341;
  const frameSeq = (frames, ms) => frames.map(f => ({ f, ms }));
  const range = (from, to) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from <= to ? from + i : from - i);
  const PET_COMMON = {
    curious: { sheet: 'curious', keys: frameSeq(range(0, 23), 30) },
    stretch: { sheet: 'curious', keys: frameSeq([...range(24, 35), ...range(34, 24)], 34) },
    idle: { sheet: 'curious', keys: frameSeq([...range(0, 11), ...range(10, 1)], 34) },
    jump: { sheet: 'jump', keys: frameSeq(range(0, 35), 28) },
    action: { sheet: 'action', keys: frameSeq(range(0, 35), 28) }
  };
  const PET_MOTION = {
    fox: { loops: [2, 2], action: PET_COMMON.action },
    owl: { loops: [2, 2], action: PET_COMMON.action },
    squirrel: { loops: [2, 2], action: PET_COMMON.action }
  };
  const petTimelines = {};
  function petTimeline(id) {
    if (petTimelines[id]) return petTimelines[id];
    const m = PET_MOTION[id], art = petPresentation[id], phases = [];
    let total = 0;
    const add = (name, clip, repeat = 1) => {
      const keys = [];
      for (let i = 0; i < repeat; i++) keys.push(...clip.keys);
      const ms = keys.reduce((sum, key) => sum + key.ms, 0);
      phases.push({ name, clip, keys, ms, start: total });
      total += ms;
    };
    add('curious', PET_COMMON.curious, 2);
    add(art.action, m.action, m.loops[0]);
    add('jump', PET_COMMON.jump);
    add('stretch', PET_COMMON.stretch);
    add('jump', PET_COMMON.jump);
    add(art.action, m.action, m.loops[1]);
    add('idle', PET_COMMON.idle);
    return petTimelines[id] = { phases, total };
  }
  function petPose(timeline, t) {
    const phase = timeline.phases.findLast(p => t >= p.start) || timeline.phases[0];
    const local = t - phase.start;
    let at = 0, index = 0;
    while (index < phase.keys.length - 1 && local >= at + phase.keys[index].ms) at += phase.keys[index++].ms;
    const cur = phase.keys[index];
    const next = phase.keys[Math.min(index + 1, phase.keys.length - 1)];
    const sub = Math.max(0, Math.min(1, (local - at) / Math.max(1, cur.ms)));
    return { phase: phase.name, sheet: phase.clip.sheet, frame: cur.f, nextFrame: next.f, sub, local, phaseMs: phase.ms };
  }
  function petAirMetrics(id, pose) {
    const f = pose.frame;
    if (pose.phase === 'jump') {
      if (f <= 6) return { lift: 0, crouch: Math.sin(Math.PI * f / 12) };
      if (f <= 24) return { lift: (id === 'owl' ? 30 : 32) * Math.sin(Math.PI * (f - 6) / 18), crouch: 0 };
      if (f <= 30) return { lift: 0, crouch: 0.85 * Math.sin(Math.PI * (f - 24) / 6) };
      return { lift: 0, crouch: 0 };
    }
    if (pose.phase === 'fly') return { lift: 16 + 10 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (f / 36))), crouch: 0 };
    if (pose.phase === 'run') return { lift: 24 * Math.max(0, Math.sin(2 * Math.PI * (f / 36))), crouch: 0 };
    if (pose.phase === 'play') return { lift: 22 * Math.max(0, Math.sin(2 * Math.PI * (f / 36))), crouch: 0 };
    if (pose.phase === 'stretch' && f >= 27) return { lift: 8 * ((f - 27) / 8), crouch: 0 };
    return { lift: 0, crouch: 0 };
  }
  function createPetFX(art) {
    const motes = Array.from({ length: 8 }, (_, i) => ({
      x: 56 + ((i * 37) % 272),
      y: 72 + ((i * 53) % 248),
      vx: ((i % 2) ? 1 : -1) * (5 + (i % 4) * 2.5),
      vy: -(11 + (i % 5) * 3.5),
      r: 2.2 + (i % 3) * 0.9,
      phase: i * 0.85,
      color: art.motes[i % art.motes.length]
    }));
    const rig = window.BlokPetRig ? window.BlokPetRig.createRigState(art.rig) : { targetGazeX: 0, targetGazeY: 0 };
    return { motes, puffs: [], lift: 0, lean: 0, targetLean: 0, leanVel: 0, tapSpring: 0, tapVel: 0, lastFrameNum: -1, rig };
  }
  const petRigHelpers = { spawnBurst: spawnPetBurst, drawParticles: drawPetParticles };
  function drawArticulatedPet(activity, pose, now, dt, snap = false) {
    window.BlokPetRig.drawPet(activity.art.rig, activity.ctx, activity.art, activity.fx, pose, now, dt, snap, activity.seed, petRigHelpers);
  }
  function drawPetParticles(ctx, fx, now, dt) {
    for (const m of fx.motes) {
      m.x += m.vx * dt + Math.sin(now / 520 + m.phase) * 7 * dt;
      m.y += m.vy * dt;
      if (m.y < 54) { m.y = 330; m.x = 56 + (Math.random() * 272); }
      if (m.x < 36) m.x = 348;
      else if (m.x > 348) m.x = 36;
      const a = 0.22 + 0.28 * (0.5 + 0.5 * Math.sin(now / 360 + m.phase * 2));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (let i = fx.puffs.length - 1; i >= 0; i--) {
      const p = fx.puffs[i];
      p.life += dt;
      if (p.life >= p.maxLife) { fx.puffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.5 * dt);
      const t = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - t) * (p.sparkle ? 0.78 : 0.34);
      ctx.fillStyle = p.sparkle ? p.color : 'rgba(255, 248, 236, 0.9)';
      const rad = p.r * (p.sparkle ? (1 - t * 0.5) : (0.7 + t * 0.9));
      ctx.beginPath();
      if (p.sparkle) {
        ctx.moveTo(p.x, p.y - rad * 1.3);
        ctx.quadraticCurveTo(p.x, p.y, p.x + rad * 1.3, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + rad * 1.3);
        ctx.quadraticCurveTo(p.x, p.y, p.x - rad * 1.3, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - rad * 1.3);
      } else {
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }
  function spawnPetBurst(fx, art, count = 7, sparkle = false) {
    const cx = art.shadowX;
    for (let i = 0; i < count; i++) {
      const side = (i % 2 ? 1 : -1) * (0.4 + Math.random() * 0.9);
      fx.puffs.push({
        x: cx + side * 26,
        y: PET_GROUND - 4 - Math.random() * 14,
        vx: side * (22 + Math.random() * 28),
        vy: -(12 + Math.random() * 26),
        life: 0,
        maxLife: 0.42 + Math.random() * 0.24,
        r: sparkle ? 3.2 + Math.random() * 2.2 : 5 + Math.random() * 4.5,
        sparkle: sparkle || i % 3 === 0,
        color: art.motes[i % art.motes.length]
      });
    }
    if (fx.puffs.length > 28) fx.puffs.splice(0, fx.puffs.length - 28);
  }
  const petBlendCanvas = document.createElement('canvas');
  petBlendCanvas.width = petBlendCanvas.height = PET_FRAME;
  const petBlendCtx = petBlendCanvas.getContext('2d');
  if (petBlendCtx) petBlendCtx.imageSmoothingQuality = 'high';
  function drawPet(activity, pose, now, dt, snap = false) {
    if (activity.art.rig && window.BlokPetRig) return drawArticulatedPet(activity, pose, now, dt, snap);
    const ctx = activity.ctx, S = PET_FRAME, art = activity.art, fx = activity.fx;
    const air = petAirMetrics(activity.id, pose);
    fx.lift = snap ? air.lift : fx.lift + (air.lift - fx.lift) * Math.min(1, dt * 16);

    // Step frame transitions trigger subtle dust / sparkle bursts
    if (pose.frame !== fx.lastFrameNum) {
      if (pose.phase === 'jump' && (pose.frame === 7 || pose.frame === 24)) spawnPetBurst(fx, art, 6, pose.frame === 7);
      else if ((pose.phase === 'run' || pose.phase === 'play') && pose.frame === 0) spawnPetBurst(fx, art, 4, false);
      fx.lastFrameNum = pose.frame;
    }

    // Spring-damped pointer gaze lean + tap recoil
    fx.leanVel = (fx.leanVel + (fx.targetLean - fx.lean) * 180 * dt) * Math.exp(-14 * dt);
    fx.lean += fx.leanVel * dt;
    fx.tapVel = (fx.tapVel - fx.tapSpring * 260 * dt) * Math.exp(-11 * dt);
    fx.tapSpring += fx.tapVel * dt;

    ctx.clearRect(0, 0, S, S);

    // 1. Soft illuminated habitat aura behind the pet
    const pulse = Math.sin(now / 340 + activity.seed);
    const auraR = 148 + 8 * pulse;
    const g = ctx.createRadialGradient(art.shadowX, 226 - fx.lift * 0.45, 16, art.shadowX, 226 - fx.lift * 0.45, auraR);
    g.addColorStop(0, `rgba(${art.aura}, ${0.18 + 0.04 * pulse})`);
    g.addColorStop(0.6, `rgba(${art.aura}, 0.06)`);
    g.addColorStop(1, `rgba(${art.aura}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 2. Dynamic ground contact shadow reacting to jump height & crouch squash
    const airScale = Math.max(0.58, 1 - fx.lift / 78) * (1 + air.crouch * 0.08);
    const shAlpha = Math.max(0.11, 0.25 * (1 - fx.lift / 62) * (1 + air.crouch * 0.12));
    const shGrad = ctx.createRadialGradient(art.shadowX, PET_GROUND + 2, 4, art.shadowX, PET_GROUND + 2, art.shadow * airScale);
    shGrad.addColorStop(0, `rgba(28, 22, 44, ${shAlpha.toFixed(3)})`);
    shGrad.addColorStop(0.65, `rgba(28, 22, 44, ${(shAlpha * 0.42).toFixed(3)})`);
    shGrad.addColorStop(1, 'rgba(28, 22, 44, 0)');
    ctx.save();
    ctx.translate(art.shadowX, PET_GROUND + 2);
    ctx.scale(1, 13 / Math.max(1, art.shadow * airScale));
    ctx.beginPath();
    ctx.arc(0, 0, art.shadow * airScale, 0, Math.PI * 2);
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.restore();

    // 3. Ground-anchored subtle breathing flex + pointer gaze shear + 60fps sub-frame sprite blend
    const wave = Math.sin(now / 285 + activity.seed);
    const bScale = air.lift < 2 ? 0.008 * wave : 0;
    const sy = 1 + bScale + fx.tapSpring;
    const sx = 1 - 0.6 * bScale - 0.5 * fx.tapSpring;
    const sheet = activity.sheets[pose.sheet];
    ctx.save();
    ctx.translate(art.shadowX, PET_GROUND);
    ctx.transform(sx, 0, fx.lean, sy, 0, 0);
    if (petBlendCtx && pose.nextFrame !== pose.frame && pose.sub > 0.05 && pose.sub < 0.95) {
      petBlendCtx.clearRect(0, 0, S, S);
      petBlendCtx.globalCompositeOperation = 'source-over';
      petBlendCtx.globalAlpha = 1 - pose.sub;
      petBlendCtx.drawImage(sheet, (pose.frame % PET_GRID) * S, Math.floor(pose.frame / PET_GRID) * S, S, S, 0, 0, S, S);
      petBlendCtx.globalCompositeOperation = 'lighter';
      petBlendCtx.globalAlpha = pose.sub;
      petBlendCtx.drawImage(sheet, (pose.nextFrame % PET_GRID) * S, Math.floor(pose.nextFrame / PET_GRID) * S, S, S, 0, 0, S, S);
      petBlendCtx.globalAlpha = 1;
      petBlendCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(petBlendCanvas, -art.shadowX, -PET_GROUND, S, S);
    } else {
      ctx.drawImage(
        sheet,
        (pose.frame % PET_GRID) * S,
        Math.floor(pose.frame / PET_GRID) * S,
        S, S, -art.shadowX, -PET_GROUND, S, S
      );
    }
    ctx.restore();

    // 4. Floating habitat motes + jump/tap dust bursts & sparkles
    for (const m of fx.motes) {
      m.x += m.vx * dt + Math.sin(now / 520 + m.phase) * 7 * dt;
      m.y += m.vy * dt;
      if (m.y < 54) { m.y = 330; m.x = 56 + (Math.random() * 272); }
      if (m.x < 36) m.x = 348;
      else if (m.x > 348) m.x = 36;
      const a = 0.22 + 0.28 * (0.5 + 0.5 * Math.sin(now / 360 + m.phase * 2));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (let i = fx.puffs.length - 1; i >= 0; i--) {
      const p = fx.puffs[i];
      p.life += dt;
      if (p.life >= p.maxLife) { fx.puffs.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.5 * dt);
      const t = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - t) * (p.sparkle ? 0.72 : 0.34);
      ctx.fillStyle = p.sparkle ? p.color : 'rgba(255, 248, 236, 0.9)';
      const rad = p.r * (p.sparkle ? (1 - t * 0.5) : (0.7 + t * 0.9));
      ctx.beginPath();
      if (p.sparkle) {
        ctx.moveTo(p.x, p.y - rad * 1.3);
        ctx.quadraticCurveTo(p.x, p.y, p.x + rad * 1.3, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + rad * 1.3);
        ctx.quadraticCurveTo(p.x, p.y, p.x - rad * 1.3, p.y);
        ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - rad * 1.3);
      } else {
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }
  const petSheetCache = new Map();
  let petSheetRelease = 0;
  function loadPetImage(url) {
    if (!petSheetCache.has(url)) {
      const image = new Image();
      image.src = url;
      petSheetCache.set(url, image.decode().then(() => image, error => { petSheetCache.delete(url); throw error; }));
    }
    return petSheetCache.get(url);
  }
  const petTickers = new Set();
  let petFrameRequest = 0;
  function petTick(now) {
    petFrameRequest = 0;
    for (const activity of petTickers) activity.tick(now);
    if (petTickers.size) petFrameRequest = requestAnimationFrame(petTick);
  }
  const petMotionScenes = new Set();
  const petActivities = new WeakMap();
  function stopPetActivity(scene) {
    const activity = petActivities.get(scene);
    if (activity) {
      activity.events.abort();
      petTickers.delete(activity);
      if (!petTickers.size && petFrameRequest) { cancelAnimationFrame(petFrameRequest); petFrameRequest = 0; }
      petActivities.delete(scene);
    }
    const sleeping = !!scene.closest('.sleeping');
    scene.dataset.petActivity = sleeping ? 'sleep' : 'idle';
    scene.dataset.petLayer = sleeping ? 'sleep' : 'idle';
    delete scene.dataset.petFrame;
    const canvas = scene.querySelector('.pet-art-motion');
    if (canvas.dataset.drawn) { delete canvas.dataset.drawn; canvas.getContext('2d').clearRect(0, 0, PET_FRAME, PET_FRAME); }
  }
  function startPetActivity(scene, sleeping = false) {
    if (petActivities.get(scene)?.sleeping === sleeping) return;
    if (petActivities.has(scene)) stopPetActivity(scene);
    const id = scene.dataset.petVisual, art = petPresentation[id];
    const canvas = scene.querySelector('.pet-art-motion'), poster = scene.querySelector('.pet-art-awake');
    const seed = id === 'fox' ? 0.3 : id === 'owl' ? 2.1 : 4.2;
    const activity = { id, canvas, poster, art, sleeping, seed, fx: createPetFX(art), events: new AbortController(), sheets: {}, origin: 0, lastDraw: 0, lastFrame: '' };
    petActivities.set(scene, activity);
    scene.dataset.petActivity = sleeping ? 'sleep' : 'idle';
    scene.dataset.petLayer = sleeping ? 'sleep' : 'idle';
    if (sleeping) return;
    const timeline = petTimeline(id);
    const phaseStart = name => timeline.phases.find(p => p.name === name).start;
    activity.seek = ms => { const now = performance.now(); activity.origin = now - ms; activity.lastFrame = ''; if (activity.ready) activity.tick(now, true); };
    const stage = scene.closest('.pet-card-visual, #petLobbyPortrait, #gamePetPortrait') || scene.parentElement;
    if (stage) {
      const sig = { signal: activity.events.signal, passive: true };
      stage.addEventListener('pointerdown', () => {
        if (!activity.ready) return;
        activity.fx.tapSpring = -0.09;
        activity.fx.tapVel = 0.55;
        spawnPetBurst(activity.fx, art, 9, true);
        activity.seek(phaseStart('jump'));
      }, sig);
      stage.addEventListener('pointermove', e => {
        const rect = stage.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
          const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
          activity.fx.targetLean = nx * 0.025;
          activity.fx.rig.targetGazeX = nx;
          activity.fx.rig.targetGazeY = ny;
        }
      }, sig);
      stage.addEventListener('pointerleave', () => {
        activity.fx.targetLean = 0;
        activity.fx.rig.targetGazeX = 0;
        activity.fx.rig.targetGazeY = 0;
      }, sig);
    }
    activity.tick = (now, force = false) => {
      if (!activity.ready) return;
      const dt = activity.lastDraw ? Math.min(0.05, Math.max(0.004, (now - activity.lastDraw) / 1000)) : 0.016;
      if (!force && activity.lastDraw && now - activity.lastDraw < 14 && canvas.dataset.drawn === '1') return;
      activity.lastDraw = now;
      const pose = petPose(timeline, (now - activity.origin) % timeline.total);
      if (scene.dataset.petActivity !== pose.phase) scene.dataset.petActivity = pose.phase;
      const frame = pose.sheet + ':' + pose.frame;
      if (frame !== activity.lastFrame) {
        activity.lastFrame = frame;
        scene.dataset.petFrame = frame;
      }
      drawPet(activity, pose, now, dt, force);
      canvas.dataset.drawn = '1';
      if (scene.dataset.petLayer !== 'motion') scene.dataset.petLayer = 'motion';
    };
    Promise.all([...Object.values(art.sheets).map(loadPetImage), poster.decode()]).then(images => {
      if (petActivities.get(scene) !== activity) return;
      activity.ctx = canvas.getContext('2d');
      activity.ctx.imageSmoothingQuality = 'high';
      for (const [index, name] of Object.keys(art.sheets).entries()) activity.sheets[name] = images[index];
      activity.ready = true;
      const now = performance.now();
      activity.origin = now;
      activity.tick(now, true);
      petTickers.add(activity);
      if (!petFrameRequest) petFrameRequest = requestAnimationFrame(petTick);
    }).catch(() => {
      if (petActivities.get(scene) === activity) stopPetActivity(scene);
    });
  }
  function syncPetScene(scene) {
    const sleeping = !!scene.closest('.sleeping');
    const covered = ($('petDialog').open && !scene.closest('#petDialog'))
      || ($('petRestDialog').open && !scene.closest('#petRestDialog'));
    const moving = !document.hidden && !covered && document.documentElement.dataset.motion !== 'reduced'
      && scene.getClientRects().length > 0;
    if (moving) startPetActivity(scene, sleeping);
    else stopPetActivity(scene);
    scene.dataset.petMoving = String(!!moving);
  }
  function syncPetAnimations() {
    const scenes = document.querySelectorAll('[data-pet-visual]');
    if (!scenes.length) return;
    for (const old of petMotionScenes) if (!old.isConnected) {
      stopPetActivity(old);
      petMotionScenes.delete(old);
    }
    for (const scene of scenes) {
      petMotionScenes.add(scene);
      syncPetScene(scene);
    }
    clearTimeout(petSheetRelease);
    if (!petTickers.size && petSheetCache.size) {
      petSheetRelease = setTimeout(() => { if (!petTickers.size) petSheetCache.clear(); }, 15000);
    }
  }
  document.addEventListener('visibilitychange', syncPetAnimations);
  function petArtwork(id, className = '') {
    const art = petPresentation[id], extra = className ? ' ' + className : '';
    return '<span class="pet-avatar-scene" data-pet-visual="' + id + '" aria-hidden="true">'
      + '<img class="pet-art pet-art-awake' + extra + '" src="' + art.artwork + '" alt="" draggable="false">'
      + '<canvas class="pet-art pet-art-motion' + extra + '" width="384" height="384"></canvas>'
      + '<img class="pet-art pet-art-sleep' + extra + '" src="' + art.sleepingArtwork + '" alt="" draggable="false">'
      + '<span class="pet-dreams"><i>z</i><i>z</i><i>Z</i></span></span>';
  }
  function animatePetWake(id) {
    if (document.documentElement.dataset.motion === 'reduced') return;
    for (const scene of document.querySelectorAll('[data-pet-visual="' + id + '"]')) {
      scene.classList.add('pet-waking');
      scene.addEventListener('animationend', event => {
        if (event.target === scene) scene.classList.remove('pet-waking');
      }, { once: true });
    }
  }
  function updatePetAvatar(container, id) {
    const key = id || '';
    if (container.dataset.pet !== key) {
      container.innerHTML = id ? petArtwork(id) : '';
      container.dataset.pet = key;
    }
  }
  let petUpgradeTick = 0;
  function syncPetUpgradeTimer() {
    const anyUpgrading = Object.values(P.data.pets).some(pet => P.isUpgrading(pet));
    const shouldTick = $('petDialog').open && anyUpgrading;
    if (shouldTick && !petUpgradeTick) {
      petUpgradeTick = setInterval(() => {
        if (!$('petDialog').open) { syncPetUpgradeTimer(); return; }
        const now = Date.now();
        const finished = P.syncUpgrades(now);
        if (finished.length) {
          P.commit();
          renderMarket();
          celebratePetUpgrade(finished[finished.length - 1]);
          return;
        }
        // In-place text/progress update every second without replacing buttons mid-click.
        for (const [id, pet] of Object.entries(P.data.pets)) {
          if (!P.isUpgrading(pet, now)) continue;
          const card = $('petCards').querySelector('[data-pet-card="' + id + '"]');
          if (!card) continue;
          const remText = P.formatDuration(P.upgradeRemainingMs(pet, now));
          const b = card.querySelector('.pet-meter.upgrading label b');
          if (b && b.textContent !== remText) b.textContent = remText;
          const prog = card.querySelector('.pet-meter.upgrading progress');
          if (prog) prog.value = +(P.upgradeProgress(pet, now) * 100).toFixed(1);
          const btn = card.querySelector('.pet-upgrade-button');
          if (btn) btn.textContent = 'Eğitimde · ' + remText;
        }
      }, 1000);
    } else if (!shouldTick && petUpgradeTick) {
      clearInterval(petUpgradeTick);
      petUpgradeTick = 0;
    }
  }
  function renderPetSummary() {
    const finished = P.syncUpgrades();
    if (finished.length) P.commit();
    $('petWallet').textContent = fmt(Math.floor(P.data.wallet + 1e-8)) + ' Pati';
    const chosen = P.data.selected, cp = P.data.pets[chosen];
    const lobbyPortrait = $('petLobbyPortrait');
    updatePetAvatar(lobbyPortrait, cp ? chosen : null);
    lobbyPortrait.classList.toggle('sleeping', !!cp && cp.sleepAt !== null);
    lobbyPortrait.classList.toggle('is-empty', !cp);
    const chosenUpgrading = !!cp && P.isUpgrading(cp);
    $('petChosen').textContent = cp ? P.catalog[chosen].name + (cp.sleepAt !== null ? ' dinleniyor.' : chosenUpgrading ? ' eğitimde.' : ' yanında.') : 'Arkadaşını seç.';
    $('petChosenHint').textContent = cp
      ? (cp.sleepAt !== null
        ? 'Uyandığında yeni oyunlara katılabilir.'
        : 'Seviye ' + cp.level + ' · Enerji ' + Math.floor(P.energy(cp)) + '/100' + (chosenUpgrading ? ' · Sv. ' + (cp.level + 1) + ': ' + P.formatDuration(P.upgradeRemainingMs(cp), true) : ''))
      : 'Bir arkadaş seç, birlikte ilerleyin.';
    $('petNone').setAttribute('aria-pressed', String(!cp));
    $('petOwnedCount').textContent = Object.keys(P.data.pets).length;
    $('petMarketCount').textContent = Object.keys(P.catalog).length;
    if (!g) { syncPetAnimations(); return; }
    const on = P.active(g), p = g.pet && P.data.pets[g.pet.id];
    const name = p ? P.catalog[g.pet.id].name : 'Petsiz oyun';
    const gamePortrait = $('gamePetPortrait');
    updatePetAvatar(gamePortrait, p ? g.pet.id : null);
    updatePetAvatar($('petRestPortrait'), p ? g.pet.id : null);
    gamePortrait.classList.toggle('sleeping', !!p && p.sleepAt !== null);
    gamePortrait.classList.toggle('is-empty', !p);
    gamePortrait.classList.toggle('inactive', !!p && !on);
    syncPetAnimations();
    const detail = on
      ? 'Sv. ' + g.pet.level + ' · Enerji ' + Math.ceil(P.energy(p)) + '/100 · ' + P.description(g.pet.id, g.pet.level)
      : p ? (p.sleepAt !== null ? 'Dinleniyor · Lobiden uyandır' : P.energy(p) > 0 ? 'Hazır · Sv. ' + g.pet.level + ' · Geri çağırabilirsin' : 'Yorgun · Lobiden uyut') : 'Oynadıkça Pati kazan';
    $('gamePetLabel').innerHTML = '<strong class="game-pet-name">' + name + '</strong><small class="game-pet-detail">' + detail + '</small>';
    $('gamePetSleep').hidden = !on && !P.canRecall(g);
    $('gamePetSleep').textContent = on ? 'Uyut' : 'Geri çağır';
    $('gamePetSleep').disabled = busy;
  }
  function renderMarket() {
    renderPetSummary();
    $('marketBalance').textContent = fmt(Math.floor(P.data.wallet + 1e-8)) + ' Pati';
    const now = Date.now();
    const template = document.createElement('template');
    template.innerHTML = Object.entries(P.catalog).filter(([id]) => petTab === 'market' || P.data.pets[id]).map(([id,c]) => {
      const p = P.data.pets[id], level = p ? p.level : 1;
      const e = p ? P.energy(p, now) : 100;
      const sleeping = !!p && p.sleepAt !== null;
      const upgrading = !!p && P.isUpgrading(p, now);
      const remMs = upgrading ? P.upgradeRemainingMs(p, now) : 0;
      const upProg = upgrading ? P.upgradeProgress(p, now) : 0;
      const showProgression = petTab === 'owned';
      const isChosen = !!p && P.data.selected === id;
      const selected = isChosen && !sleeping;
      const state = sleeping ? 'sleeping' : selected ? 'selected' : p ? 'owned' : 'locked';
      const status = sleeping
        ? (isChosen ? 'Seçili · Dinleniyor' : 'Dinleniyor')
        : selected
          ? (upgrading ? 'Seçili · Eğitimde' : 'Seçili')
          : p
            ? (upgrading ? 'Eğitimde' : 'Koleksiyonunda')
            : 'Keşfet';
      const button = (kind,label,disabled=false,className='') => '<button class="btn '+className+'" data-pet="'+id+'" data-action="'+kind+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
      const xpNeeded = P.needed(level);
      const patiCost = P.cost(level);
      const durLabel = P.formatDuration(P.upgradeDurationMs(level), true);
      const canUpgrade = p && level < 10 && !upgrading && p.xp + 1e-8 >= xpNeeded && P.data.wallet + 1e-8 >= patiCost;
      const upgradeRequirement = p && level < 10
        ? (upgrading
          ? 'Sv. ' + (level + 1) + ' eğitimi sürüyor · Oyun kapalıyken de ilerler.'
          : (p.xp + 1e-8 < xpNeeded ? fmt(Math.ceil(xpNeeded - p.xp - 1e-8)) + ' deneyim daha gerekiyor. ' : '')
            + (P.data.wallet + 1e-8 < patiCost ? fmt(Math.ceil(patiCost - P.data.wallet - 1e-8)) + ' Pati daha gerekiyor.' : '')
            + (canUpgrade ? 'Yükseltmeye hazır · Eğitim süresi: ' + durLabel : ''))
        : '';
      const energyDetail = sleeping ? (e >= 100 ? 'Tamamen dinlendi · Uyandırabilirsin' : 'Tam dinlenmeye ' + P.restMinutes(p, now) + ' dakika') : e <= 20 ? 'Kısa bir uyku iyi gelir.' : 'Oynamaya hazır';
      const trainingMeter = upgrading
        ? '<div class="pet-meter upgrading"><label>Sv. ' + (level + 1) + ' eğitimi <b>' + P.formatDuration(remMs) + '</b></label><progress aria-label="' + c.name + ' yükseltme eğitimi" max="100" value="' + (upProg * 100).toFixed(1) + '"></progress><small>Oyun kapalıyken de sürer · Mevcut seviyede oynayabilirsin.</small></div>'
        : '';
      const stats = p && showProgression ? '<div class="pet-stats"><div class="pet-meter energy"><label>Enerji <b>'+Math.floor(e)+'/100</b></label><progress aria-label="'+c.name+' enerjisi" max="100" value="'+e+'"></progress><small>'+energyDetail+'</small></div><div class="pet-meter experience"><label>Deneyim <b>'+fmt(Math.floor(p.xp))+' / '+(level<10?fmt(xpNeeded):'MAKS')+'</b></label><progress aria-label="'+c.name+' deneyimi" max="'+(xpNeeded||1)+'" value="'+(level<10?p.xp:1)+'"></progress><small>'+(level<10?'Birlikte oynadıkça artar.':'En yüksek seviyeye ulaştı.')+'</small></div>'+trainingMeter+'</div>' : '';
      const upgradeButton = level < 10
        ? (upgrading
          ? button('upgrade', 'Eğitimde · ' + P.formatDuration(remMs), true, 'pet-upgrade-button')
          : button('upgrade', 'Yükselt · ' + fmt(patiCost) + ' Pati · ' + durLabel, !canUpgrade, 'pet-upgrade-button'))
          + '<small class="pet-upgrade-requirement">' + upgradeRequirement + '</small>'
        : '<b class="pet-max-level">En yüksek seviye</b>';
      const actions = p
        ? (showProgression?'':'<p class="pet-unlock-note">Deneyim ve yükseltmeler Petlerim bölümünde.</p>')+'<div class="pet-actions">'+button('select',isChosen?'Seçili':'Seç',sleeping||e<=0||P.data.selected===id,'pet-action-primary')+button(sleeping?'wake':'sleep',sleeping?'Uyandır':'Uyut',false,'pet-action-quiet')+(showProgression?upgradeButton:'')+'</div>'
        : '<p class="pet-unlock-note">'+petPresentation[id].flavor+'</p><div class="pet-actions">'+button('buy','Sahiplen · '+fmt(c.price)+' Pati',P.data.wallet<c.price,'pet-action-primary')+(P.data.wallet<c.price?'<small class="pet-upgrade-requirement">'+fmt(Math.ceil(c.price-P.data.wallet))+' Pati daha gerekiyor.</small>':'')+'</div>';
      return '<article class="pet-card" data-pet-card="'+id+'" data-state="'+state+'"><div class="pet-card-visual"><div class="pet-portrait '+id+(sleeping?' sleeping':'')+'">'+petArtwork(id)+'</div><span class="pet-card-status">'+status+'</span><span class="pet-level-badge">'+(p?'Sv. '+level:'Sv. 1–10')+'</span></div><div class="pet-card-body"><div class="pet-card-heading"><span class="pet-species">'+c.animal+'</span><h3>'+c.name+'</h3></div><p class="pet-card-tagline">'+petPresentation[id].role+'</p><div class="pet-ability"><small>YETENEK</small><strong>'+P.description(id,level)+'</strong></div>'+(level<10?'<p class="pet-max-bonus">Seviye 10 · '+P.description(id,10)+'</p>':'')+stats+actions+'</div></article>';
    }).join('');
    // Preserve live image nodes when energy/text updates; replacing them restarts the loop.
    const cards = $('petCards'), retained = new Set();
    for (const next of Array.from(template.content.children)) {
      const id = next.dataset.petCard;
      const current = cards.querySelector('[data-pet-card="' + id + '"]');
      retained.add(id);
      if (!current) { cards.appendChild(next); continue; }
      current.dataset.state = next.dataset.state;
      const portrait = current.querySelector('.pet-portrait'), nextPortrait = next.querySelector('.pet-portrait');
      portrait.className = nextPortrait.className;
      for (const selector of ['.pet-card-status', '.pet-level-badge', '.pet-card-body']) {
        const from = next.querySelector(selector), to = current.querySelector(selector);
        if (to.innerHTML !== from.innerHTML) to.innerHTML = from.innerHTML;
      }
    }
    for (const card of Array.from(cards.children)) if (!retained.has(card.dataset.petCard)) card.remove();
    syncPetAnimations();
    syncPetUpgradeTimer();
    for (const b of document.querySelectorAll('[data-pet-tab]')) b.setAttribute('aria-pressed',String(b.dataset.petTab===petTab));
  }
  let petTab = 'owned';
  function sleepPet(id) {
    if (busy) return;
    const affected = Object.values(P.data.games).some(s => s.pet && s.pet.id === id && s.pet.active && !s.over) || (g.pet && g.pet.id===id && P.active(g));
    if (affected && !window.confirm('Pet uyurken oyunlarına petsiz devam edebilirsin. Uyandırdıktan sonra aynı peti geri çağırabilirsin; başlangıç hediyesi tekrarlanmaz. Uykuya bırakılsın mı?')) return;
    P.action('sleep',id); P.tune(g); if (hasSavedGame) saveGame(); else P.commit(); renderMarket(); syncSlideUI();
  }
  $('petOpen').onclick = () => {
    const finished = P.syncUpgrades();
    if (finished.length) P.commit();
    $('petDialog').showModal();
    renderMarket();
    if (finished.length) celebratePetUpgrade(finished[finished.length - 1]);
  };
  $('petDialog').addEventListener('close', () => { syncPetAnimations(); syncPetUpgradeTimer(); });
  $('petRestDialog').addEventListener('close', syncPetAnimations);
  $('petClose').onclick = () => $('petDialog').close();
  $('petNone').onclick = () => { P.action('none'); P.commit(); renderMarket(); };
  function setTestWallet(amount) {
    P.data.wallet = amount;
    const saved = P.commit();
    renderMarket();
    $('petTestStatus').textContent = saved ? 'Test bakiyesi: ' + fmt(Math.floor(amount)) + ' Pati · Kaydedildi' : 'Bakiye değişti ancak kaydedilemedi.';
  }
  $('petTestAdd100').onclick = () => setTestWallet(P.data.wallet + 100);
  $('petTestAdd1000').onclick = () => setTestWallet(P.data.wallet + 1000);
  $('petTestReset').onclick = () => setTestWallet(0);
  $('petTestXP').onclick = () => {
    for (const pet of Object.values(P.data.pets)) {
      if (pet.level < 10) pet.xp = Math.max(pet.xp, P.needed(pet.level));
    }
    const saved = P.commit();
    renderMarket();
    $('petTestStatus').textContent = saved ? 'Petlerin bir sonraki yükseltme deneyimi tamamlandı. Şimdi Yükselt düğmesini kullanabilirsin.' : 'Deneyim değişti ancak kaydedilemedi.';
  };
  $('petTestFinishUpgrade').onclick = () => {
    const now = Date.now();
    let count = 0;
    for (const pet of Object.values(P.data.pets)) {
      if (P.isUpgrading(pet, now)) { pet.upgradeUntil = now - 1; count++; }
    }
    const finished = P.syncUpgrades(now);
    const saved = P.commit();
    renderMarket();
    if (finished.length) celebratePetUpgrade(finished[finished.length - 1]);
    $('petTestStatus').textContent = !count
      ? 'Şu an eğitimde bekleyen bir pet yok.'
      : saved ? 'Devam eden yükseltme eğitimi tamamlandı.' : 'Eğitim tamamlandı ancak kaydedilemedi.';
  };
  $('gamePetSleep').onclick = () => {
    if (busy) return;
    if (P.active(g)) return sleepPet(g.pet.id);
    if (P.recall(g)) {
      saveGame(); syncSlideUI();
      setHint(P.catalog[g.pet.id].name + ' geri geldi! Yetenekleri sonraki hamlelerde geçerli.');
      fitBoard();
    }
  };
  let petCelebrationTimer;
  const petUpgradeNotice = document.createElement('div');
  petUpgradeNotice.className = 'pet-upgrade-notice';
  petUpgradeNotice.setAttribute('role', 'status');
  petUpgradeNotice.setAttribute('aria-live', 'polite');
  petUpgradeNotice.hidden = true;
  $('petDialog').appendChild(petUpgradeNotice);
  function announceTrainingStarted(id) {
    clearTimeout(petCelebrationTimer);
    const pet = P.data.pets[id];
    const nextLevel = pet.level + 1;
    petUpgradeNotice.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = '✦ ' + P.catalog[id].name + ' Sv. ' + nextLevel + ' eğitimine başladı!';
    const detail = document.createElement('span');
    detail.textContent = 'Kalan süre: ' + P.formatDuration(P.upgradeRemainingMs(pet), true) + ' · Oyun kapalıyken de ilerler, mevcut seviyesinde oynayabilirsin.';
    petUpgradeNotice.append(title, detail);
    petUpgradeNotice.hidden = false;
    petCelebrationTimer = setTimeout(() => { petUpgradeNotice.hidden = true; }, 4200);
  }
  function celebratePetUpgrade(id) {
    S.play('level');
    S.celebrate('level_up', { priority: true });
    clearTimeout(petCelebrationTimer);
    const level = P.data.pets[id].level;
    const button = $('petCards').querySelector('[data-pet="' + id + '"]');
    const card = button && button.closest('.pet-card');
    for (const old of $('petCards').querySelectorAll('.pet-upgraded')) old.classList.remove('pet-upgraded');
    if (card) {
      card.classList.add('pet-upgraded');
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
    }
    petUpgradeNotice.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = '✦ ' + P.catalog[id].name + ' seviye ' + level + ' oldu!';
    const detail = document.createElement('span');
    detail.textContent = P.description(id, level) + ' · Yeni oyunlarda geçerli';
    petUpgradeNotice.append(title, detail);
    petUpgradeNotice.hidden = false;
    petCelebrationTimer = setTimeout(() => {
      petUpgradeNotice.hidden = true;
      if (card) card.classList.remove('pet-upgraded');
    }, 4000);
  }
  $('petDialog').addEventListener('close', () => {
    clearTimeout(petCelebrationTimer);
    petUpgradeNotice.hidden = true;
  });
  $('petCards').onclick = event => {
    const b = event.target.closest('[data-action]'); if (!b || busy) return;
    if (b.dataset.action === 'sleep') return sleepPet(b.dataset.pet);
    const id = b.dataset.pet, previousLevel = P.data.pets[id]?.level;
    const wasSleeping = P.data.pets[id]?.sleepAt != null;
    const wasUpgrading = P.isUpgrading(P.data.pets[id]);
    P.action(b.dataset.action,id); P.commit(); renderMarket();
    if (b.dataset.action === 'wake' && wasSleeping && P.data.pets[id].sleepAt === null) animatePetWake(id);
    if (b.dataset.action === 'upgrade') {
      if (P.data.pets[id]?.level > previousLevel) celebratePetUpgrade(id);
      else if (!wasUpgrading && P.isUpgrading(P.data.pets[id])) announceTrainingStarted(id);
    }
  };
  for (const b of document.querySelectorAll('[data-pet-tab]')) b.onclick = () => { petTab=b.dataset.petTab; renderMarket(); };
  function restContinue(lobby) { g.petRestNotice=false; $('petRestDialog').close(); saveGame(); if(lobby) showScreen('lobby'); }
  $('petRestContinue').onclick = () => restContinue(false);
  $('petRestLobby').onclick = () => restContinue(true);
  $('petRestDialog').addEventListener('cancel',e => { e.preventDefault(); restContinue(false); });
  setInterval(() => { if ($('petDialog').open) renderMarket(); else renderPetSummary(); },30000);

  // ---------- başlangıç ----------
  const legend = $('legend');
  for (const v of [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048]) legend.appendChild(makeTile(v));

  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => { if (screen === 'game' && g && !drag && !busy) { fitBoard(); measure(); renderTray(false); } });
    for (const node of [$('gameScreen'), el.hint, el.slidebar, el.tray, document.querySelector('.stats')]) observer.observe(node);
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(snapshot);
  function boot(data) {
    const preferred = store.get('blok2048.size', 8);
    const restored = restoreGame(data) || restoreGame(store.get(SAVE_KEY, null)) || restoreSizedGame(preferred);
    hasSavedGame = !!restored;
    configureBoard(restored ? restored.size : ([5, 6, 7, 8].includes(preferred) ? preferred : 8));
    g = restored || C.newGame({ start: 4 });
    if (restored) saveGame(); // Tek kayıt kullanan eski sürümü boyuta özel kayda taşı.
    renderAll();
    showScreen('lobby');
  }
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data ? hot.data : {});

  // Yalnızca otomatik test sırasında (test bayrağı varken) kullanılan kanca
  if (window.__BLOK_TEST) {
    Object.defineProperty(window.__BLOK_TEST, 'g', { get: () => g });
    Object.assign(window.__BLOK_TEST, { play, playSlide, selectDir, cancelPending, syncSlideUI, renderAll, measure, showOver, isBusy: () => busy });
    // Pet motion hooks: read a pet's timeline and jump to a point in it (ms into the loop).
    const petScene = id => document.querySelector('[data-pet-visual="' + id + '"][data-pet-moving="true"]')
      || document.querySelector('[data-pet-visual="' + id + '"]');
    Object.assign(window.__BLOK_TEST, {
      petTimeline: id => petTimeline(id).phases.map(p => [p.name, p.start, p.ms]),
      petSeek: (id, ms) => petActivities.get(petScene(id))?.seek?.(ms)
    });
  }
})();
