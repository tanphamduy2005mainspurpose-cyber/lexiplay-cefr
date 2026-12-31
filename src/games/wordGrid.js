(function () {
  'use strict';

  var CFG = window.ECHO_CONFIG;
  var ART = CFG.ART_SPEC;
  var V4G = (CFG.V4_THEME && CFG.V4_THEME.wordGrid) || {};
  var WG = CFG.BALANCE.wordGrid;
  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Ads = window.AdManager;
  var Vocab = window.VocabCefrLoader;

  var CANVAS_SIZE = 420;
  var EASY_DIRS = [[0, 1], [1, 0], [1, 1]];
  var HARD_DIRS = [[0, -1], [-1, 0], [-1, -1], [1, -1], [-1, 1]];
  var FILLER_LETTERS = 'ETAOINSRHLDCUMPBGFVKYW';

  var dom = {};
  var ctx = null;
  var callbacks = {};
  var initialized = false;

  var active = false;
  var gridState = 'IDLE'; // IDLE | PLAYING | PAUSED | REVEALING_TIMEOUT | OVERTIME_PROMPT | GAME_OVER
  var adBusy = false;
  var rafId = null;
  var revealTimeoutId = null;
  var lastFrameMs = 0;

  var activeLevelId = 'A1';
  var cefrSpec = CFG.getCefrSpec('A1');
  var vocabData = window.VOCAB_CEFR_FALLBACK;
  var run = null;

  var drag = {
    active: false,
    pointerId: null,
    startR: -1,
    startC: -1,
    cells: [],
    preview: '',
  };

  function cacheDom() {
    dom.canvas = document.getElementById('grid-canvas');
    ctx = dom.canvas ? dom.canvas.getContext('2d') : null;
    dom.canvasWrap = document.getElementById('grid-canvas-wrap');

    dom.levelBadge = document.getElementById('grid-level-badge');
    dom.sizeBadge = document.getElementById('grid-size-badge');
    dom.scoreVal = document.getElementById('grid-score-val');
    dom.timerText = document.getElementById('grid-timer-text');
    dom.timerFill = document.getElementById('grid-timer-fill');
    dom.goldVal = document.getElementById('grid-gold-val');
    dom.btnPause = document.getElementById('grid-btn-pause');

    dom.btnHint = document.getElementById('grid-btn-hint');
    dom.btnSilent = document.getElementById('grid-btn-silent');
    dom.btnHard = document.getElementById('grid-btn-hard');
    dom.previewPill = document.getElementById('grid-preview-pill');
    dom.clueList = document.getElementById('grid-clue-list');

    dom.screens = {
      PAUSED: document.getElementById('grid-screen-pause'),
      OVERTIME_PROMPT: document.getElementById('grid-screen-overtime'),
      GAME_OVER: document.getElementById('grid-screen-gameover'),
    };

    dom.pauseSummary = document.getElementById('grid-pause-summary');
    dom.btnResume = document.getElementById('grid-btn-resume');
    dom.btnPauseRestart = document.getElementById('grid-btn-pause-restart');
    dom.btnPauseHub = document.getElementById('grid-btn-pause-hub');

    dom.overtimeStats = document.getElementById('grid-overtime-stats');
    dom.btnOvertimeAd = document.getElementById('grid-btn-overtime-ad');
    dom.btnOvertimeSkip = document.getElementById('grid-btn-overtime-skip');

    dom.goBadges = document.getElementById('grid-go-badges');
    dom.goScore = document.getElementById('grid-go-score');
    dom.goBest = document.getElementById('grid-go-best');
    dom.goBoards = document.getElementById('grid-go-boards');
    dom.goWords = document.getElementById('grid-go-words');
    dom.goCombo = document.getElementById('grid-go-combo');
    dom.goGold = document.getElementById('grid-go-gold');
    dom.btnDoubleGold = document.getElementById('grid-btn-double-gold');
    dom.goReview = document.getElementById('grid-go-review');
    dom.btnGoReplay = document.getElementById('grid-btn-go-replay');
    dom.btnGoNitro = document.getElementById('grid-btn-go-nitro');
    dom.btnGoHub = document.getElementById('grid-btn-go-hub');
  }

  function setupCanvas() {
    if (!dom.canvas || !ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, ART.viewport.maxDpr);
    dom.canvas.width = Math.round(CANVAS_SIZE * dpr);
    dom.canvas.height = Math.round(CANVAS_SIZE * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function shuffle(arr, rng) {
    var rnd = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  // v9.0 Mulberry32 deterministic PRNG for Daily Challenge 9x9 board!
  function createSeededRng(seedStr) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    var a = h >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function toast(msg, ms) {
    if (callbacks.showToast) callbacks.showToast(msg, ms);
  }

  function clearRevealTimeout() {
    if (revealTimeoutId !== null) {
      clearTimeout(revealTimeoutId);
      revealTimeoutId = null;
    }
  }

  function clearDrag() {
    drag.active = false;
    drag.pointerId = null;
    drag.startR = -1;
    drag.startC = -1;
    drag.cells = [];
    drag.preview = '';
    if (dom.previewPill) {
      dom.previewPill.textContent = 'Vuốt ngang, dọc hoặc chéo 8 hướng để nối từ';
      dom.previewPill.classList.remove('active-word');
    }
  }

  function setScreen(nextState) {
    gridState = nextState;
    Object.keys(dom.screens).forEach(function (k) {
      var el = dom.screens[k];
      if (!el) return;
      var show = k === nextState;
      el.classList.toggle('hidden', !show);
      el.setAttribute('aria-hidden', show ? 'false' : 'true');
    });
    if (nextState !== 'PLAYING') clearDrag();
  }

  function syncSettingsUi() {
    if (!initialized) return;
    var st = Storage.getState();
    dom.btnSilent.textContent = st.settings.silent ? 'SILENT' : 'AUDIO';
    dom.btnSilent.classList.toggle('silent-on', st.settings.silent);
    dom.btnHard.textContent = st.settings.hard ? 'HARD' : 'NORM';
    dom.btnHard.classList.toggle('hard-on', st.settings.hard);
    dom.btnHard.disabled = st.settings.silent;
    if (active && run && run.board) renderClueChips();
  }

  // ==================== PURE BOARD GENERATOR (TESTABLE ON 18 COMBINATIONS) ====================
  function isPureAlpha(word) {
    return typeof word === 'string' && /^[a-zA-Z]+$/.test(word);
  }

  function getSizeRules(size, levelSpec) {
    if (size === 3) return { minLen: 3, maxLen: 3, minWords: 2, targetWords: 3 };
    if (size === 4) return { minLen: 3, maxLen: 4, minWords: 3, targetWords: 4 };
    var t9 = (levelSpec && levelSpec.gridWords9x9) || 5;
    return { minLen: 4, maxLen: 9, minWords: 5, targetWords: t9 };
  }

  function gatherWordCandidates(data, levelId, size, storageState, usedIdsSet) {
    var levelSpec = CFG.getCefrSpec(levelId);
    var rules = getSizeRules(size, levelSpec);
    var st = storageState || (Storage ? Storage.getState() : { poolMode: 'smart', levelTiers: {} });
    var unlockedTier = (st.levelTiers && st.levelTiers[levelId]) || 1;

    var smart = Vocab.buildSmartWordPool(data, levelId, st.poolMode || 'smart', st);
    var unlocked = Vocab.getLevelWords(data, levelId, unlockedTier);
    var allLevel = Vocab.getAllLevelWords(data, levelId);
    var allGlobal = (data && Array.isArray(data.words)) ? data.words : Vocab.FALLBACK_DATA.words;

    var tiersOfSources = [
      { list: smart.words, borrowed: false },
      { list: shuffle(unlocked), borrowed: false },
      { list: shuffle(allLevel), borrowed: false },
      { list: shuffle(allGlobal), borrowed: true },
    ];

    var result = [];
    var seenUpper = {};

    for (var s = 0; s < tiersOfSources.length; s++) {
      var src = tiersOfSources[s];
      for (var i = 0; i < src.list.length; i++) {
        var w = src.list[i];
        if (!w || !isPureAlpha(w.word)) continue;
        var up = w.word.toUpperCase();
        if (up.length < rules.minLen || up.length > rules.maxLen) continue;
        if (seenUpper[up]) continue;
        if (usedIdsSet && usedIdsSet[w.id] && s < 2) continue;
        seenUpper[up] = true;
        result.push({
          wordObj: w,
          upper: up,
          borrowedLevel: src.borrowed && w.level !== levelId ? w.level : null,
        });
        if (result.length >= 24) break;
      }
      if (result.length >= rules.targetWords + 6) break;
    }

    return result;
  }

  function canPlaceWord(grid, size, wordStr, r0, c0, dr, dc) {
    var len = wordStr.length;
    var rEnd = r0 + dr * (len - 1);
    var cEnd = c0 + dc * (len - 1);
    if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) return false;
    for (var k = 0; k < len; k++) {
      var cell = grid[r0 + dr * k][c0 + dc * k];
      if (cell !== '' && cell !== wordStr[k]) return false;
    }
    return true;
  }

  function placeWordOnGrid(grid, wordStr, r0, c0, dr, dc) {
    var cells = [];
    for (var k = 0; k < wordStr.length; k++) {
      var r = r0 + dr * k;
      var c = c0 + dc * k;
      grid[r][c] = wordStr[k];
      cells.push({ r: r, c: c });
    }
    return cells;
  }

  function generateBoard(data, levelId, size, storageState, usedIdsSet, rng) {
    var rnd = rng || Math.random;
    var levelSpec = CFG.getCefrSpec(levelId);
    var rules = getSizeRules(size, levelSpec);
    var hardRate = levelSpec.gridHardDirRate || 0.25;
    var baseCandidates = gatherWordCandidates(data || vocabData, levelId, size, storageState, usedIdsSet);

    var bestBoard = null;

    for (var attempt = 0; attempt < 12; attempt++) {
      var grid = [];
      for (var r = 0; r < size; r++) {
        var row = [];
        for (var c = 0; c < size; c++) row.push('');
        grid.push(row);
      }

      // Take target slice, slightly randomized on retries, longest first for cleaner packing
      var slice = attempt === 0 ? baseCandidates.slice(0, rules.targetWords + 4) : shuffle(baseCandidates, rnd).slice(0, rules.targetWords + 6);
      slice.sort(function (a, b) { return b.upper.length - a.upper.length; });

      var placed = [];
      for (var wIdx = 0; wIdx < slice.length && placed.length < rules.targetWords; wIdx++) {
        var cand = slice[wIdx];
        var str = cand.upper;
        var ok = false;

        // Try up to 90 placements mixing easy & hard directions according to CEFR
        for (var tries = 0; tries < 90; tries++) {
          var dirPool = (rnd() < hardRate && tries < 60) ? HARD_DIRS : EASY_DIRS.concat(HARD_DIRS);
          var dir = dirPool[Math.floor(rnd() * dirPool.length)];
          var r0 = Math.floor(rnd() * size);
          var c0 = Math.floor(rnd() * size);
          if (canPlaceWord(grid, size, str, r0, c0, dir[0], dir[1])) {
            var cells = placeWordOnGrid(grid, str, r0, c0, dir[0], dir[1]);
            placed.push({
              wordObj: cand.wordObj,
              upper: str,
              borrowedLevel: cand.borrowedLevel,
              cells: cells,
              found: false,
              colorIdx: placed.length % WG.foundPalette.length,
            });
            ok = true;
            break;
          }
        }

        // Exhaustive scan fallback for this candidate before skipping
        if (!ok) {
          var allDirs = EASY_DIRS.concat(HARD_DIRS);
          outer:
          for (var rr = 0; rr < size; rr++) {
            for (var cc = 0; cc < size; cc++) {
              for (var d = 0; d < allDirs.length; d++) {
                if (canPlaceWord(grid, size, str, rr, cc, allDirs[d][0], allDirs[d][1])) {
                  var cList = placeWordOnGrid(grid, str, rr, cc, allDirs[d][0], allDirs[d][1]);
                  placed.push({
                    wordObj: cand.wordObj,
                    upper: str,
                    borrowedLevel: cand.borrowedLevel,
                    cells: cList,
                    found: false,
                    colorIdx: placed.length % WG.foundPalette.length,
                  });
                  ok = true;
                  break outer;
                }
              }
            }
          }
        }
      }

      if (!bestBoard || placed.length > bestBoard.words.length) {
        bestBoard = { size: size, grid: grid, words: placed };
      }
      if (placed.length >= rules.targetWords) break;
    }

    // Fill remaining empty cells with weighted uppercase letters
    for (var fr = 0; fr < size; fr++) {
      for (var fc = 0; fc < size; fc++) {
        if (!bestBoard.grid[fr][fc]) {
          bestBoard.grid[fr][fc] = FILLER_LETTERS[Math.floor(rnd() * FILLER_LETTERS.length)];
        }
      }
    }

    return bestBoard;
  }

  function generateDailyBoard(data, levelId, dateKey) {
    var dKey = dateKey || (Storage && Storage.getLocalDateKey ? Storage.getLocalDateKey() : '2026-01-01');
    var lv = levelId || 'A1';
    var rng = createSeededRng(dKey + ':' + lv);
    var src = (data && Array.isArray(data.words)) ? data.words : Vocab.FALLBACK_DATA.words;
    var levelAlpha = src.filter(function (w) {
      return w && w.level === lv && isPureAlpha(w.word) && w.word.length >= 4 && w.word.length <= 9;
    });
    var ordered = shuffle(levelAlpha, rng);
    var fakeState = { poolMode: 'all', levelTiers: { A1: 4, A2: 4, B1: 4, B2: 4, C1: 4, C2: 4 }, weakIds: [], studiedIds: [] };
    var fakeData = { words: ordered };
    var board = generateBoard(fakeData, lv, 9, fakeState, {}, rng);
    board.dateKey = dKey;
    board.isDaily = true;
    return board;
  }

  // ==================== RUN STATE & GAMEPLAY ====================
  function createRunState(levelId, mode) {
    var st = Storage.getState();
    activeLevelId = levelId || st.activeLevel || 'A1';
    cefrSpec = CFG.getCefrSpec(activeLevelId);
    var resLv = st.upgrades.resonance_amp || 0;
    var extraHints = (resLv >= 4 ? 2 : resLv >= 2 ? 1 : 0);
    var focusBonus = (st.upgrades.focus_clock || 0) * 3;

    var isDaily = mode === 'daily';
    var isLadder = mode === 'ladder';
    var startSize = isDaily ? 9 : isLadder ? 3 : Number(mode) || 3;
    var dailySec = (CFG.V9_SPEC && CFG.V9_SPEC.wordGrid3d.dailySec) || 75;
    var baseTime = isDaily ? dailySec : isLadder ? WG.ladderStartSec : (WG.quickStartSec[startSize] || 45);
    var startTime = isDaily ? dailySec : Math.min(WG.maxTimeSec, baseTime + (cefrSpec.gridStartBonusSec || 0) + focusBonus);

    return {
      levelId: activeLevelId,
      mode: isDaily ? 'daily' : (isLadder ? 'ladder' : 'quick'),
      isDaily: isDaily,
      dailyCompleted: false,
      quickSize: startSize,
      currentSize: startSize,
      timeLeft: startTime,
      flipWaveStartMs: performance.now(),
      score: 0,
      combo: 0,
      maxCombo: 0,
      wordsFound: 0,
      boardsCleared: 0,
      goldEarned: 0,
      goldDoubled: false,
      overtimeUsed: false,
      freeHints: WG.freeHintsBase + extraHints,
      hintCell: null, // { r, c, timerMs }
      usedIds: {},
      missedWords: [],
      board: null,
      meta: {
        swift_boots: st.upgrades.swift_boots || 0,
        pulse_core: st.upgrades.pulse_core || 0,
        resonance_amp: resLv,
        focus_clock: st.upgrades.focus_clock || 0,
      },
    };
  }

  function loadNextBoard(size) {
    run.currentSize = size;
    run.hintCell = null;
    run.flipWaveStartMs = performance.now();
    clearDrag();
    run.board = run.isDaily
      ? generateDailyBoard(vocabData, run.levelId)
      : generateBoard(vocabData, run.levelId, size, Storage.getState(), run.usedIds);
    run.board.words.forEach(function (entry) {
      run.usedIds[entry.wordObj.id] = true;
    });
    renderClueChips();
    updateHudDom();
  }

  function updateHudDom() {
    if (!run) return;
    dom.levelBadge.textContent = run.isDaily ? ('📅 DAILY · ' + run.levelId) : ('CEFR ' + run.levelId);
    dom.sizeBadge.textContent = run.currentSize + '×' + run.currentSize + (run.isDaily ? ' · THỬ THÁCH NGÀY' : run.mode === 'ladder' ? ' · LEO THANG' : ' · QUICK');
    dom.scoreVal.textContent = String(run.score);
    dom.goldVal.textContent = String(run.goldEarned);

    dom.timerText.textContent = run.timeLeft.toFixed(1) + 's';
    var pct = Math.max(0, Math.min(100, (run.timeLeft / WG.maxTimeSec) * 100));
    dom.timerFill.style.width = pct.toFixed(1) + '%';
    dom.timerFill.classList.toggle('warn', run.timeLeft < 20 && run.timeLeft >= 10);
    dom.timerFill.classList.toggle('danger', run.timeLeft < 10);
    dom.timerText.classList.toggle('danger', run.timeLeft < 10);

    dom.btnHint.textContent = run.freeHints > 0
      ? '💡 Hint (' + run.freeHints + ')'
      : '💡 Hint (' + WG.paidHintCost + '🪙)';
  }

  function renderClueChips() {
    if (!run || !run.board) return;
    var st = Storage.getState();
    var hard = st.settings.hard && !st.settings.silent && AudioSys.canUseTts();

    dom.clueList.innerHTML = '';
    run.board.words.forEach(function (entry) {
      var chip = document.createElement('div');
      chip.className = 'grid-clue-chip' + (entry.found ? ' found' : '');
      if (entry.found) {
        var hl = (V4G.highlights && V4G.highlights[entry.colorIdx % V4G.highlights.length]) || null;
        chip.style.borderColor = hl ? hl.border : WG.foundStroke[entry.colorIdx];
        if (hl && Storage.getState().settings.theme !== 'dusk') {
          chip.style.background = hl.chipBg;
          chip.style.color = '#1D1B2E';
        }
      }

      var labelSpan = document.createElement('span');
      labelSpan.className = 'clue-text';
      if (entry.found) {
        labelSpan.textContent = entry.wordObj.word + ' — ' + entry.wordObj.correct;
      } else if (hard) {
        labelSpan.textContent = entry.upper.length + ' chữ cái (Nghe)';
      } else {
        labelSpan.textContent = entry.wordObj.correct + (entry.borrowedLevel ? ' [' + entry.borrowedLevel + ']' : '');
      }

      var speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'clue-speak-btn';
      speakBtn.title = 'Nghe phát âm tiếng Anh';
      speakBtn.textContent = '🔊';
      speakBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        AudioSys.unlock();
        if (AudioSys.isSilent()) { toast('Đang bật SILENT — tắt Silent để nghe phát âm.', 1500); return; }
        AudioSys.speakWord(entry.wordObj.word);
      });

      chip.appendChild(labelSpan);
      chip.appendChild(speakBtn);
      dom.clueList.appendChild(chip);
    });
  }

  function triggerHint() {
    if (!active || !run || gridState !== 'PLAYING' || !run.board) return;
    var unfound = run.board.words.filter(function (w) { return !w.found; });
    if (!unfound.length) return;

    AudioSys.unlock();
    if (run.freeHints > 0) {
      run.freeHints -= 1;
    } else {
      var pay = Storage.spendGold(WG.paidHintCost);
      if (!pay.ok) {
        toast('Không đủ ' + WG.paidHintCost + ' Vàng để mua thêm Hint!', 1600);
        return;
      }
    }

    var target = unfound[0];
    var firstCell = target.cells[0];
    run.hintCell = { r: firstCell.r, c: firstCell.c, timerMs: 3200 };
    AudioSys.sfxBeaconSpawn();
    if (!Storage.getState().settings.silent) {
      AudioSys.speakWord(target.wordObj.word);
    }
    toast('💡 Chữ đầu tiên "' + target.upper[0] + '" đang nháy sáng trên lưới!', 1800);
    updateHudDom();
  }

  function checkSelection() {
    if (!run || !run.board || !drag.cells.length) return;
    var str = drag.preview;
    var revStr = str.split('').reverse().join('');

    var matched = null;
    for (var i = 0; i < run.board.words.length; i++) {
      var entry = run.board.words[i];
      if (entry.found) continue;
      if (entry.upper === str || entry.upper === revStr) {
        matched = entry;
        break;
      }
    }

    if (matched) {
      matched.found = true;
      // Lock the exact cell path the player swiped if length matches
      if (drag.cells.length === matched.upper.length) {
        matched.cells = drag.cells.slice();
      }
      if (run.hintCell && run.hintCell.r === matched.cells[0].r && run.hintCell.c === matched.cells[0].c) {
        run.hintCell = null;
      }

      var sz = run.currentSize;
      var hard = Storage.getState().settings.hard;
      run.wordsFound += 1;
      run.combo += 1;
      if (run.combo > run.maxCombo) run.maxCombo = run.combo;

      var timeAdd = WG.wordTimeBonus[sz] || 5;
      run.timeLeft = Math.min(WG.maxTimeSec, run.timeLeft + timeAdd);

      var goldBase = WG.wordGoldBase[sz] || 10;
      var pulseMult = 1 + 0.1 * run.meta.pulse_core;
      var goldGain = Math.round(goldBase * cefrSpec.gridGoldMult * pulseMult * (hard ? WG.hardGoldMult : 1));
      run.goldEarned += goldGain;
      run.score += Math.round((sz === 9 ? 160 : 90) * (1 + 0.15 * Math.min(5, run.combo)));

      var outcome = Storage.recordWordOutcome(matched.wordObj.id, true);
      AudioSys.sfxCorrectShockwave();
      if (!Storage.getState().settings.silent) {
        AudioSys.speakWord(matched.wordObj.word);
      }
      toast(
        (outcome.promotedToMastered ? '★ MASTERED ' : '✓ ') +
          matched.wordObj.word.toUpperCase() + ' (+' + timeAdd + 's · +' + goldGain + '🪙)',
        1400
      );

      renderClueChips();
      updateHudDom();

      // Check board clear
      var remaining = run.board.words.filter(function (w) { return !w.found; });
      if (!remaining.length) {
        handleBoardCleared();
      }
    } else if (drag.cells.length >= 2) {
      // Gentle shake, NO time penalty
      run.combo = 0;
      if (dom.canvasWrap) {
        dom.canvasWrap.classList.remove('grid-shake');
        void dom.canvasWrap.offsetWidth;
        dom.canvasWrap.classList.add('grid-shake');
      }
    }
  }

  function handleBoardCleared() {
    var sz = run.currentSize;
    run.boardsCleared += 1;
    AudioSys.sfxLevelUp();
    if (AudioSys.haptic) AudioSys.haptic('fever');

    if (run.isDaily) {
      run.dailyCompleted = true;
      var dailyRes = Storage.recordDailyGridWin();
      run.score += 500 + Math.round(run.timeLeft * 10);
      if (callbacks.celebrate) callbacks.celebrate('is-cheer', true);
      toast(
        dailyRes.firstToday
          ? ('📅 HOÀN THÀNH THỬ THÁCH HÔM NAY! Nhận +' + dailyRes.rewardGold + '🪙!')
          : '📅 Hoàn thành lại bảng Thử thách hôm nay!',
        2400
      );
      finalizeGameOver();
      return;
    }

    var clearGold = WG.boardClearGold[sz] || 15;
    run.goldEarned += clearGold;
    run.score += sz * 40;

    var swiftBonus = run.meta.swift_boots;
    var nextSize = sz;
    var bonusTime = 15;

    if (run.mode === 'ladder') {
      if (sz === 3) {
        nextSize = 4;
        bonusTime = WG.ladderBonus4x4Sec + swiftBonus;
      } else {
        nextSize = 9;
        bonusTime = WG.ladderBonus9x9Sec + swiftBonus;
      }
    } else {
      bonusTime = (sz === 9 ? 45 : sz === 4 ? 25 : 15) + swiftBonus;
    }

    run.timeLeft = Math.min(WG.maxTimeSec, run.timeLeft + bonusTime);
    if (callbacks.celebrate) callbacks.celebrate('is-cheer', true);
    toast('★ XONG BẢNG ' + sz + '×' + sz + '! Lên ' + nextSize + '×' + nextSize + ' (+' + bonusTime + 's · +' + clearGold + '🪙)', 2000);
    loadNextBoard(nextSize);
  }

  function handleTimeUp() {
    if (!run || gridState !== 'PLAYING') return;
    run.timeLeft = 0;
    clearDrag();
    updateHudDom();
    AudioSys.stopSpeech();

    // Push all unfound words into weakIds & missedWords
    var unfound = run.board ? run.board.words.filter(function (w) { return !w.found; }) : [];
    unfound.forEach(function (entry) {
      Storage.recordWordOutcome(entry.wordObj.id, false);
      run.missedWords = run.missedWords.filter(function (m) { return m.id !== entry.wordObj.id; });
      run.missedWords.unshift(entry.wordObj);
    });
    if (run.missedWords.length > 3) run.missedWords.length = 3;

    // Briefly reveal unfound word paths on canvas for 1.2s before Overtime/Game Over
    gridState = 'REVEALING_TIMEOUT';
    clearRevealTimeout();
    revealTimeoutId = setTimeout(function () {
      revealTimeoutId = null;
      if (!active || !run) return;
      if (!run.overtimeUsed) {
        dom.overtimeStats.textContent = 'Điểm: ' + run.score + ' · Tìm được ' + run.wordsFound + ' từ · ' + run.boardsCleared + ' bảng';
        dom.btnOvertimeAd.textContent = Ads.isOffline()
          ? '⏱ Bù giờ +20s (Offline — Không khả dụng)'
          : '⏱ Bù giờ +20 giây (Xem Ad · 1 lần/trận)';
        setScreen('OVERTIME_PROMPT');
      } else {
        finalizeGameOver();
      }
    }, 1200);
  }

  function executeOvertime() {
    if (!run) return;
    run.overtimeUsed = true;
    run.timeLeft = WG.overtimeSec;
    AudioSys.sfxLevelUp();
    setScreen('PLAYING');
    lastFrameMs = performance.now();
    updateHudDom();
    toast('⏱ +' + WG.overtimeSec + ' giây bù giờ! Tiếp tục tìm từ!', 1700);
  }

  function finalizeGameOver() {
    if (!run) return;
    clearRevealTimeout();
    AudioSys.sfxGameOver();
    Ads.markGameFinished();

    Storage.addGold(run.goldEarned);
    var studyBuffBonus = 0;
    var buffRes = Storage.consumeStudyGoldBuff(run.goldEarned);
    if (buffRes.applied) {
      studyBuffBonus = buffRes.bonus;
      run.goldEarned += studyBuffBonus;
    }
    var rec = Storage.recordWordGridRun(run.levelId, run.score, run.boardsCleared);

    dom.goScore.textContent = String(run.score);
    dom.goBest.textContent = String(rec.levelBestScore);
    dom.goBoards.textContent = String(run.boardsCleared);
    dom.goWords.textContent = String(run.wordsFound);
    dom.goCombo.textContent = 'x' + run.maxCombo;
    dom.goGold.textContent = '+' + run.goldEarned + (studyBuffBonus > 0 ? ' (⚡x1.5)' : Storage.getState().settings.hard ? ' (Hard)' : '');

    dom.goBadges.innerHTML = '';
    addGoBadge('CEFR ' + run.levelId);
    addGoBadge(run.mode === 'ladder' ? 'LEO THANG' : 'QUICK ' + run.quickSize + '×' + run.quickSize);
    if (studyBuffBonus > 0) addGoBadge('⚡ STUDY BUFF x1.5 (+' + studyBuffBonus + '🪙)');
    if (rec.newBestScore && run.score > 0) {
      addGoBadge('NEW BEST SCORE!');
      if (callbacks.celebrate) callbacks.celebrate('is-cheer', true);
    }

    dom.btnDoubleGold.disabled = run.goldEarned <= 0 || run.goldDoubled;
    dom.btnDoubleGold.textContent = run.goldEarned <= 0
      ? 'Không có Vàng để nhân đôi'
      : '🪙 x2 Vàng trận này (+' + run.goldEarned + ' · Xem Ad)';

    dom.goReview.innerHTML = '';
    if (!run.missedWords.length) {
      var empty = document.createElement('div');
      empty.className = 'review-empty';
      empty.textContent = 'Xuất sắc! Bạn đã tìm sạch toàn bộ từ trong lưới.';
      dom.goReview.appendChild(empty);
    } else {
      run.missedWords.slice(0, 3).forEach(function (w) {
        var card = document.createElement('div');
        card.className = 'review-card';
        card.innerHTML =
          '<div class="review-info">' +
          '  <div class="review-word-row"><span class="review-word">' + w.word + '</span><span class="review-phonetic mono">' + w.phonetic + '</span></div>' +
          '  <div class="review-meaning">→ ' + w.correct + '</div>' +
          '  <div class="review-example">' + w.example + '</div>' +
          '</div>';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'review-audio-btn';
        btn.textContent = '🔊';
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          if (AudioSys.isSilent()) { toast('Đang bật SILENT — tắt Silent để nghe phát âm.', 1600); return; }
          AudioSys.speakWord(w.word);
        });
        card.appendChild(btn);
        dom.goReview.appendChild(card);
      });
    }

    setScreen('GAME_OVER');
  }

  function addGoBadge(text) {
    var b = document.createElement('span');
    b.className = 'go-badge mono';
    b.textContent = text;
    dom.goBadges.appendChild(b);
  }

  function openPauseScreen() {
    if (!active || !run || gridState !== 'PLAYING') return;
    AudioSys.stopSpeech();
    dom.pauseSummary.textContent =
      'CEFR ' + run.levelId + ' · Lưới ' + run.currentSize + '×' + run.currentSize + ' · ' + run.timeLeft.toFixed(1) + 's còn lại · ' + run.score + ' điểm';
    setScreen('PAUSED');
  }

  // ==================== 8-DIRECTION SNAP-TO-LINE POINTER LOGIC ====================
  function pointerToBoard(clientX, clientY) {
    var rect = dom.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((clientY - rect.top) / rect.height) * CANVAS_SIZE,
    };
  }

  function updateDragToPoint(px, py) {
    if (!drag.active || !run || !run.board) return;
    var size = run.board.size;
    var pad = 10;
    var cellSize = (CANVAS_SIZE - pad * 2) / size;

    var startCx = pad + (drag.startC + 0.5) * cellSize;
    var startCy = pad + (drag.startR + 0.5) * cellSize;
    var dx = px - startCx;
    var dy = py - startCy;
    var dist = Math.hypot(dx, dy);

    var cells = [{ r: drag.startR, c: drag.startC }];
    if (dist >= cellSize * 0.32) {
      // Snap angle strictly to one of the 8 compass directions (multiples of 45 deg)
      var octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      var ang = octant * (Math.PI / 4);
      var dr = Math.round(Math.sin(ang));
      var dc = Math.round(Math.cos(ang));

      var stepDist = Math.hypot(dr, dc) * cellSize;
      var ux = dc / Math.hypot(dr, dc);
      var uy = dr / Math.hypot(dr, dc);
      var proj = dx * ux + dy * uy;
      var steps = Math.max(0, Math.round(proj / stepDist));

      for (var k = 1; k <= steps; k++) {
        var nr = drag.startR + dr * k;
        var nc = drag.startC + dc * k;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
        cells.push({ r: nr, c: nc });
      }
    }

    drag.cells = cells;
    var letters = '';
    for (var i = 0; i < cells.length; i++) {
      letters += run.board.grid[cells[i].r][cells[i].c];
    }
    drag.preview = letters;
    if (dom.previewPill) {
      dom.previewPill.textContent = letters || '...';
      dom.previewPill.classList.add('active-word');
    }
  }

  // ==================== TACTILE IVORY SCRABBLE BOARD RENDER ====================
  function drawHighlightRibbon(cells, cellSize, pad, color, alpha, tileWidth) {
    if (!cells || !cells.length) return;
    var first = cells[0];
    var last = cells[cells.length - 1];
    var x1 = pad + (first.c + 0.5) * cellSize;
    var y1 = pad + (first.r + 0.5) * cellSize;
    var x2 = pad + (last.c + 0.5) * cellSize;
    var y2 = pad + (last.r + 0.5) * cellSize;

    // v9.0 2-Layer Highlight Ribbons (outer aura 0.78x alpha 0.30 + crisp inner core 0.62x alpha 0.56)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;
    ctx.globalAlpha = Math.min(0.32, alpha * 0.65);
    ctx.lineWidth = Math.max(22, tileWidth * 0.78);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = Math.min(0.58, alpha * 1.15);
    ctx.lineWidth = Math.max(17, tileWidth * 0.62);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  function renderGridCanvas(now) {
    if (!ctx || !run || !run.board) return;
    var board = run.board;
    var size = board.size;
    var pad = 10;
    var cellSize = (CANVAS_SIZE - pad * 2) / size;
    var gap = Math.max(3, Math.round(cellSize * 0.08));
    var tile = cellSize - gap;
    var depth = Math.max(2.5, Math.round(tile * 0.09));
    var rad = Math.max(4, Math.round(tile * 0.16));

    // Scrabble Deep Green Felt Background (#1C4532 Day / #153326 Dusk)
    var isDusk = Storage.getState().settings.theme === 'dusk';
    ctx.fillStyle = isDusk ? (V4G.boardFeltDusk || '#153326') : (V4G.boardFeltDay || '#1C4532');
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Quick lookup for active dragged cells so tiles press down & turn #FEF08A
    var activeSet = {};
    if (drag.active && drag.cells.length) {
      for (var d = 0; d < drag.cells.length; d++) {
        activeSet[drag.cells[d].r + '_' + drag.cells[d].c] = true;
      }
    }

    // 1. Draw v9.0 3D Extruded Solid Ivory Letter Cubes (3px bottom + 2.5px right + 2.5px drag press + 3D flip wave!)
    var waveElapsed = now - (run.flipWaveStartMs || 0);
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        var x = pad + c * cellSize + gap / 2;
        var y = pad + r * cellSize + gap / 2;
        var isDragged = Boolean(activeSet[r + '_' + c]);
        var isHint = Boolean(run.hintCell && run.hintCell.timerMs > 0 && run.hintCell.r === r && run.hintCell.c === c);
        var pressOff = isDragged ? 2.5 : 0;

        var cellDelay = (r + c) * 32;
        var flipScaleY = 1;
        if (waveElapsed >= cellDelay && waveElapsed < cellDelay + 220) {
          var fp = (waveElapsed - cellDelay) / 220;
          flipScaleY = Math.max(0.06, Math.abs(Math.cos(fp * Math.PI)));
        }

        ctx.save();
        if (flipScaleY < 0.999) {
          ctx.translate(x + tile * 0.5, y + tile * 0.5);
          ctx.scale(1, flipScaleY);
          ctx.translate(-(x + tile * 0.5), -(y + tile * 0.5));
        }

        // Right 3D extrusion bevel (+2.5px)
        ctx.fillStyle = isDragged ? '#EAB308' : '#E7DEC8';
        ctx.beginPath();
        ctx.roundRect(x + 2.5, y + pressOff, tile - 1, tile - depth, rad);
        ctx.fill();

        // Bottom 3D Ledge (+3px)
        ctx.fillStyle = isDragged ? (V4G.tileActiveLedge || '#CA8A04') : (V4G.tileLedge || '#D6C7A9');
        ctx.beginPath();
        ctx.roundRect(x, y + Math.max(3, depth), tile, tile - depth, rad);
        ctx.fill();

        // Ivory Cube Face (#FFFBF0 or #FEF08A when active)
        ctx.fillStyle = isDragged ? (V4G.tileActiveFace || '#FEF08A') : (V4G.tileFace || '#FFFBF0');
        ctx.beginPath();
        ctx.roundRect(x, y + pressOff, tile, tile - depth, rad);
        ctx.fill();

        // Crisp top specular highlight (#FFFFFF)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + rad, y + pressOff + 0.8);
        ctx.lineTo(x + tile - rad, y + pressOff + 0.8);
        ctx.stroke();

        // Hint pulsing amber ring on first letter
        if (isHint) {
          var pulse = 0.5 + 0.5 * Math.sin(now * 0.012);
          ctx.fillStyle = 'rgba(250, 204, 21, ' + (0.28 + pulse * 0.30).toFixed(2) + ')';
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(x, y + pressOff, tile, tile - depth, rad);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Highlight Ribbons Layer (BETWEEN Ivory Tile Face & Deep Ink Letters!)
    var hlList = V4G.highlights || [];
    for (var i = 0; i < board.words.length; i++) {
      var entry = board.words[i];
      if (entry.found) {
        var hlColor = hlList.length ? hlList[entry.colorIdx % hlList.length].ribbon : WG.foundPalette[entry.colorIdx];
        drawHighlightRibbon(entry.cells, cellSize, pad, hlColor, 0.48, tile);
      } else if (gridState === 'REVEALING_TIMEOUT') {
        drawHighlightRibbon(entry.cells, cellSize, pad, '#FB7185', 0.55, tile);
      }
    }

    if (drag.active && drag.cells.length) {
      drawHighlightRibbon(drag.cells, cellSize, pad, '#FACC15', 0.42, tile);
    }

    // 3. Deep Ink Letters on TOP (100% Alpha, #1D1B2E — razor sharp even at 9x9!)
    var fontSize = Math.max(15, Math.round(tile * 0.56));
    ctx.font = '800 ' + fontSize + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = V4G.tileInk || '#1D1B2E';

    for (var lr = 0; lr < size; lr++) {
      for (var lc = 0; lc < size; lc++) {
        var isAct = Boolean(activeSet[lr + '_' + lc]);
        var cx = pad + (lc + 0.5) * cellSize;
        var cy = pad + (lr + 0.5) * cellSize - depth * 0.35 + (isAct ? 1.5 : 0);
        ctx.fillText(board.grid[lr][lc], cx, cy);
      }
    }
  }

  function loop(now) {
    if (!active) { rafId = null; return; }
    var dt = Math.min(Math.max((now - lastFrameMs) / 1000, 0), 0.05);
    lastFrameMs = now;

    if (run && gridState === 'PLAYING') {
      run.timeLeft = Math.max(0, run.timeLeft - dt);
      if (run.hintCell && run.hintCell.timerMs > 0) {
        run.hintCell.timerMs = Math.max(0, run.hintCell.timerMs - dt * 1000);
        if (run.hintCell.timerMs <= 0) run.hintCell = null;
      }
      updateHudDom();
      if (run.timeLeft <= 0) {
        handleTimeUp();
      }
    }

    renderGridCanvas(now);
    rafId = requestAnimationFrame(loop);
  }

  // ==================== LIFECYCLE & EVENTS ====================
  function handleKeyDown(e) {
    if (!active) return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (adBusy) return;
      if (gridState === 'PLAYING') { e.preventDefault(); openPauseScreen(); }
      else if (gridState === 'PAUSED') { e.preventDefault(); lastFrameMs = performance.now(); setScreen('PLAYING'); }
    } else if (e.code === 'KeyH' && gridState === 'PLAYING') {
      e.preventDefault();
      triggerHint();
    }
  }

  function handleBlur() {
    if (!active) return;
    clearDrag();
    if (gridState === 'PLAYING' && !adBusy) openPauseScreen();
  }

  function start(levelId, data, mode) {
    if (data && Array.isArray(data.words)) vocabData = data;
    stop();
    active = true;
    adBusy = false;
    setupCanvas();
    AudioSys.unlock();
    AudioSys.stopSpeech();
    Ads.resetRunFlags();

    run = createRunState(levelId, mode || 'ladder');
    syncSettingsUi();
    setScreen('PLAYING');
    loadNextBoard(run.currentSize);

    lastFrameMs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    active = false;
    adBusy = false;
    clearRevealTimeout();
    clearDrag();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    AudioSys.stopSpeech();
    run = null;
    setScreen('IDLE');
  }

  function init(cbs) {
    if (initialized) return;
    initialized = true;
    callbacks = cbs || {};
    cacheDom();
    setupCanvas();

    dom.canvas.addEventListener('pointerdown', function (e) {
      if (!active || gridState !== 'PLAYING' || !run || !run.board) return;
      e.preventDefault();
      AudioSys.unlock();
      var pt = pointerToBoard(e.clientX, e.clientY);
      var pad = 10;
      var size = run.board.size;
      var cellSize = (CANVAS_SIZE - pad * 2) / size;
      var c = Math.floor((pt.x - pad) / cellSize);
      var r = Math.floor((pt.y - pad) / cellSize);
      if (r < 0 || r >= size || c < 0 || c >= size) return;

      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.startR = r;
      drag.startC = c;
      updateDragToPoint(pt.x, pt.y);
    });

    window.addEventListener('pointermove', function (e) {
      if (!active || !drag.active || e.pointerId !== drag.pointerId) return;
      var pt = pointerToBoard(e.clientX, e.clientY);
      updateDragToPoint(pt.x, pt.y);
    });

    function finishDrag(e) {
      if (!drag.active) return;
      if (e && typeof e.pointerId === 'number' && drag.pointerId !== null && e.pointerId !== drag.pointerId) return;
      if (active && gridState === 'PLAYING') {
        checkSelection();
      }
      clearDrag();
    }

    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('resize', function () { if (active) setupCanvas(); });

    dom.btnHint.addEventListener('click', triggerHint);
    dom.btnSilent.addEventListener('click', function () { if (callbacks.toggleSilent) callbacks.toggleSilent(); });
    dom.btnHard.addEventListener('click', function () { if (callbacks.toggleHard) callbacks.toggleHard(); });
    dom.btnPause.addEventListener('click', openPauseScreen);

    dom.btnResume.addEventListener('click', function () {
      if (!active) return;
      lastFrameMs = performance.now();
      setScreen('PLAYING');
    });
    dom.btnPauseRestart.addEventListener('click', function () {
      if (!run) return;
      start(activeLevelId, vocabData, run.mode === 'ladder' ? 'ladder' : run.quickSize);
    });
    dom.btnPauseHub.addEventListener('click', function () { if (callbacks.returnToHub) callbacks.returnToHub('games'); });

    dom.btnOvertimeAd.addEventListener('click', function () {
      if (adBusy || !run) return;
      adBusy = true;
      Ads.showRewarded('grid_overtime').then(function (res) {
        adBusy = false;
        if (!active || !run) return;
        if (res.offline) { toast(res.message, 2200); return; }
        if (res.completed) executeOvertime();
      });
    });
    dom.btnOvertimeSkip.addEventListener('click', function () { if (!adBusy) finalizeGameOver(); });

    dom.btnDoubleGold.addEventListener('click', function () {
      if (adBusy || !run || run.goldDoubled || run.goldEarned <= 0) return;
      adBusy = true;
      Ads.showRewarded('double_gold').then(function (res) {
        adBusy = false;
        if (!active || !run) return;
        if (res.offline) { toast(res.message, 2200); return; }
        if (res.completed) {
          var bonus = run.goldEarned;
          run.goldDoubled = true;
          run.goldEarned += bonus;
          Storage.addGold(bonus);
          dom.goGold.textContent = '+' + run.goldEarned + ' (x2!)';
          dom.btnDoubleGold.disabled = true;
          dom.btnDoubleGold.textContent = '✓ Đã nhân đôi Vàng!';
          AudioSys.sfxPickup('gold');
          toast('Đã nhận thêm +' + bonus + ' Vàng!', 1800);
        }
      });
    });

    dom.btnGoReplay.addEventListener('click', function () {
      if (adBusy || !run) return;
      var replayMode = run.mode === 'ladder' ? 'ladder' : run.quickSize;
      adBusy = true;
      Ads.maybeShowInterstitial().then(function () {
        adBusy = false;
        if (active) start(activeLevelId, vocabData, replayMode);
      });
    });
    dom.btnGoNitro.addEventListener('click', function () {
      if (adBusy) return;
      adBusy = true;
      Ads.maybeShowInterstitial().then(function () {
        adBusy = false;
        if (callbacks.switchGame) callbacks.switchGame('nitro_lexicon');
      });
    });
    dom.btnGoHub.addEventListener('click', function () {
      if (adBusy) return;
      adBusy = true;
      Ads.maybeShowInterstitial().then(function () {
        adBusy = false;
        if (callbacks.returnToHub) callbacks.returnToHub('games');
      });
    });
  }

  window.WordGridGame = {
    init: init,
    start: start,
    stop: stop,
    isActive: function () { return active; },
    syncSettingsUi: syncSettingsUi,
    handleKeyDown: handleKeyDown,
    handleBlur: handleBlur,
    generateBoard: generateBoard,
    generateDailyBoard: generateDailyBoard,
  };
})();
